import { describe, expect, it } from 'vitest'
import { rememberPiSessionVersion, runPiSessionTree } from './rpc-session-adapter-tree'
import type { StructuredAgentSessionTreeParams } from '../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-tree-params'

type FakeSession = Parameters<typeof runPiSessionTree>[0]

function sessionWith(handler: (command: string, params: Record<string, unknown>) => unknown) {
  const calls: { command: string; params: Record<string, unknown> }[] = []
  const connection = {
    request: async (command: string, params: Record<string, unknown> = {}) => {
      calls.push({ command, params })
      return handler(command, params)
    },
    closed: false
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: test double only reaches connection.request and openedLink.
  const session = {
    connection,
    openedLink: {
      handle: { transport: 'jsonl-rpc', agent: 'pi', nativeId: '/pi/session.jsonl' }
    }
  } as unknown as FakeSession
  return { session, calls, connection }
}

const param = (action: StructuredAgentSessionTreeParams['action']) =>
  ({ action, sessionId: 'chat-1' }) as StructuredAgentSessionTreeParams

describe('runPiSessionTree', () => {
  it('maps get_tree into the shared state shape', async () => {
    const { session, calls } = sessionWith(() => ({
      tree: [
        {
          entry: { id: 'a', parentId: null, type: 'message' },
          children: [
            {
              entry: { id: 'b', parentId: 'a', type: 'message' },
              label: 'checkpoint',
              children: []
            }
          ]
        }
      ],
      leafId: 'b'
    }))
    const result = await runPiSessionTree(session, param('state'))
    expect(calls).toEqual([{ command: 'get_tree', params: {} }])
    expect(result).toEqual({
      ok: true,
      action: 'state',
      value: {
        tree: [
          {
            entry: { id: 'a', parentId: null, type: 'message' },
            children: [
              {
                entry: { id: 'b', parentId: 'a', type: 'message' },
                children: [],
                label: 'checkpoint'
              }
            ]
          }
        ],
        leafId: 'b',
        activeBranch: [
          { id: 'a', parentId: null, type: 'message' },
          { id: 'b', parentId: 'a', type: 'message' }
        ],
        stats: {
          entryCount: 2,
          activeEntryCount: 2,
          rootCount: 1,
          branchCount: 1,
          branchingNodeCount: 0
        },
        capabilities: {
          version: null,
          tree: true,
          fork: true,
          selectLeaf: false,
          setLeaf: false,
          setLabel: false,
          rewind: true
        },
        actions: { selectLeaf: false, fork: true, rewind: true, setLabel: false }
      }
    })
  })

  it('routes entries and every mutation action through the invented connection', async () => {
    const { session, calls } = sessionWith((command, params) => {
      switch (command) {
        case 'get_entries':
          return { entries: [{ id: 'e2', parentId: 'e1', type: 'message' }], leafId: 'e2' }
        case 'get_fork_messages':
          return { messages: [{ entryId: 'e1', text: 'First' }] }
        case 'fork':
          return { text: params.entryId === 'e1' ? 'First' : undefined, cancelled: false }
        case 'clone':
        case 'switch_session':
        case 'new_session':
          return { cancelled: false }
        case 'export_html':
          return { path: '/tmp/out.html' }
        default:
          return undefined
      }
    })
    expect(
      await runPiSessionTree(session, {
        ...param('entries'),
        since: 'e1'
      } as StructuredAgentSessionTreeParams)
    ).toEqual({
      ok: true,
      action: 'entries',
      value: { entries: [{ id: 'e2', parentId: 'e1', type: 'message' }], leafId: 'e2' }
    })
    expect(await runPiSessionTree(session, param('forkMessages'))).toEqual({
      ok: true,
      action: 'forkMessages',
      value: [{ entryId: 'e1', text: 'First' }]
    })
    expect(
      await runPiSessionTree(session, {
        ...param('fork'),
        entryId: 'e1'
      } as StructuredAgentSessionTreeParams)
    ).toEqual({ ok: true, action: 'fork', value: { cancelled: false, text: 'First' } })
    expect(await runPiSessionTree(session, param('clone'))).toEqual({
      ok: true,
      action: 'clone',
      value: { cancelled: false }
    })
    expect(
      await runPiSessionTree(session, {
        ...param('switchSession'),
        sessionPath: '/pi/other.jsonl'
      } as StructuredAgentSessionTreeParams)
    ).toEqual({ ok: true, action: 'switchSession', value: { cancelled: false } })
    expect(
      await runPiSessionTree(session, {
        ...param('newSession'),
        parentSession: '/pi/parent.jsonl'
      } as StructuredAgentSessionTreeParams)
    ).toEqual({ ok: true, action: 'newSession', value: { cancelled: false } })
    expect(
      await runPiSessionTree(session, {
        ...param('exportHtml'),
        outputPath: '/tmp/out.html'
      } as StructuredAgentSessionTreeParams)
    ).toEqual({ ok: true, action: 'exportHtml', value: { path: '/tmp/out.html' } })
    expect(
      await runPiSessionTree(session, {
        ...param('setSessionName'),
        name: 'Renamed'
      } as StructuredAgentSessionTreeParams)
    ).toEqual({ ok: true, action: 'setSessionName', value: { name: 'Renamed' } })
    expect(calls.map(({ command, params }) => [command, params])).toEqual([
      ['get_entries', { since: 'e1' }],
      ['get_fork_messages', {}],
      ['fork', { entryId: 'e1' }],
      ['clone', {}],
      ['switch_session', { sessionPath: '/pi/other.jsonl' }],
      ['new_session', { parentSession: '/pi/parent.jsonl' }],
      ['export_html', { outputPath: '/tmp/out.html' }],
      ['set_session_name', { name: 'Renamed' }]
    ])
  })

  it('returns safe failures for non-live sessions and older negotiated Pi versions', async () => {
    expect(await runPiSessionTree(undefined, param('state'))).toEqual({
      ok: false,
      reason: 'not-live'
    })
    const closed = sessionWith(() => ({}))
    closed.connection.closed = true
    expect(await runPiSessionTree(closed.session, param('state'))).toEqual({
      ok: false,
      reason: 'not-live'
    })
    const old = sessionWith(() => ({ tree: [], leafId: null }))
    rememberPiSessionVersion(old.session!, '0.70.0')
    expect(await runPiSessionTree(old.session, param('state'))).toEqual({
      ok: false,
      reason: 'unsupported'
    })
    expect(old.calls).toEqual([])
  })
})
