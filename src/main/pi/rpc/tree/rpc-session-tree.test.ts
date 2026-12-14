import { describe, expect, it } from 'vitest'
import {
  clonePiRpcSession,
  exportPiRpcHtml,
  forkPiRpcSession,
  negotiatePiRpcTreeCapabilities,
  newPiRpcSession,
  parsePiRpcEntriesAnswer,
  parsePiRpcTreeAnswer,
  readPiRpcEntries,
  readPiRpcForkMessages,
  readPiRpcTree,
  setPiRpcSessionName,
  switchPiRpcSession
} from './rpc-session-tree'
import { summarizePiRpcTreeAnswer } from './rpc-session-tree-summary'
import { createPiRpcSessionTreeApi as createTreeApi } from './rpc-session-tree-api'

type Call = { command: string; params: Record<string, unknown> }

function fakeConnection(handler: (command: string, params: Record<string, unknown>) => unknown) {
  const calls: Call[] = []
  return {
    calls,
    request: async (command: string, params: Record<string, unknown> = {}) => {
      calls.push({ command, params })
      return handler(command, params)
    }
  }
}

describe('Pi RPC session tree helpers', () => {
  it('negotiates capabilities behind the RPC minimum version', () => {
    expect(negotiatePiRpcTreeCapabilities('0.70.0')).toMatchObject({
      baseRpc: false,
      tree: false,
      fork: false,
      exportHtml: false
    })
    expect(negotiatePiRpcTreeCapabilities('1.7.0')).toMatchObject({
      baseRpc: true,
      tree: true,
      entries: true,
      forkMessages: true,
      fork: true,
      clone: true,
      switchSession: true,
      newSession: true,
      exportHtml: true,
      setSessionName: true
    })
  })

  it('does not send commands when the negotiated version is too old', async () => {
    const connection = fakeConnection(() => ({}))
    const result = await readPiRpcTree(connection, { version: '0.70.0' })
    expect(result).toEqual({ ok: false, reason: 'unsupported' })
    expect(connection.calls).toEqual([])
  })

  it('reads a tree snapshot with labels and leaf metadata', async () => {
    const connection = fakeConnection((command) => {
      expect(command).toBe('get_tree')
      return {
        tree: [
          {
            entry: { type: 'message', id: 'a', parentId: null },
            children: [
              {
                entry: { type: 'message', id: 'b', parentId: 'a' },
                label: 'checkpoint',
                labelTimestamp: '2026-01-01T00:00:02.000Z',
                children: []
              }
            ]
          }
        ],
        leafId: 'b'
      }
    })
    const result = await readPiRpcTree(connection, { version: '1.7.0' })
    expect(result).toEqual({
      ok: true,
      value: {
        tree: [
          {
            entry: { type: 'message', id: 'a', parentId: null },
            children: [
              {
                entry: { type: 'message', id: 'b', parentId: 'a' },
                children: [],
                label: 'checkpoint',
                labelTimestamp: '2026-01-01T00:00:02.000Z'
              }
            ]
          }
        ],
        leafId: 'b'
      }
    })
  })

  it('reads entries with and without a cursor', async () => {
    const connection = fakeConnection(() => ({
      entries: [{ id: 'e2', parentId: 'e1', type: 'message' }],
      leafId: 'e2',
      extra: true
    }))
    const all = await readPiRpcEntries(connection)
    expect(all).toEqual({
      ok: true,
      value: { entries: [{ id: 'e2', parentId: 'e1', type: 'message' }], leafId: 'e2' }
    })
    await readPiRpcEntries(connection, 'e1')
    expect(connection.calls).toEqual([
      { command: 'get_entries', params: {} },
      { command: 'get_entries', params: { since: 'e1' } }
    ])
  })

  it('forks, clones, switches, clears, exports, renames, and lists fork messages', async () => {
    const connection = fakeConnection((command, params) => {
      switch (command) {
        case 'get_fork_messages':
          return { messages: [{ entryId: 'a1', text: 'First' }, { entryId: 'a2' }] }
        case 'fork':
          return {
            text: params.entryId === 'a1' ? 'First prompt' : undefined,
            cancelled: params.entryId === 'a2'
          }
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
    expect(await readPiRpcForkMessages(connection)).toEqual({
      ok: true,
      value: [
        { entryId: 'a1', text: 'First' },
        { entryId: 'a2', text: '' }
      ]
    })
    expect(await forkPiRpcSession(connection, 'a1')).toEqual({
      ok: true,
      value: { cancelled: false, text: 'First prompt' }
    })
    expect(await forkPiRpcSession(connection, 'a2')).toEqual({
      ok: true,
      value: { cancelled: true, text: null }
    })
    expect(await clonePiRpcSession(connection)).toEqual({ ok: true, value: { cancelled: false } })
    expect(await switchPiRpcSession(connection, '/pi/other.jsonl')).toEqual({
      ok: true,
      value: { cancelled: false }
    })
    expect(await newPiRpcSession(connection, '/pi/parent.jsonl')).toEqual({
      ok: true,
      value: { cancelled: false }
    })
    expect(await exportPiRpcHtml(connection, '/tmp/out.html')).toEqual({
      ok: true,
      value: { path: '/tmp/out.html' }
    })
    expect(await setPiRpcSessionName(connection, 'Renamed')).toEqual({
      ok: true,
      value: { name: 'Renamed' }
    })
    expect(connection.calls.map(({ command, params }) => [command, params])).toEqual([
      ['get_fork_messages', {}],
      ['fork', { entryId: 'a1' }],
      ['fork', { entryId: 'a2' }],
      ['clone', {}],
      ['switch_session', { sessionPath: '/pi/other.jsonl' }],
      ['new_session', { parentSession: '/pi/parent.jsonl' }],
      ['export_html', { outputPath: '/tmp/out.html' }],
      ['set_session_name', { name: 'Renamed' }]
    ])
  })

  it('returns safe failures for malformed or unsupported answers instead of throwing', async () => {
    expect(parsePiRpcTreeAnswer({ tree: [{ nope: true }], leafId: null })).toEqual({
      tree: [],
      leafId: null
    })
    expect(parsePiRpcTreeAnswer({ tree: [{ nope: true }], leafId: 3 })).toBeNull()
    expect(parsePiRpcTreeAnswer({ tree: 'bad' })).toBeNull()
    expect(
      parsePiRpcEntriesAnswer({ entries: [{ id: 'ok', type: 'message' }], leafId: null })
    ).toEqual({
      entries: [{ id: 'ok', type: 'message', parentId: null }],
      leafId: null
    })
    expect(parsePiRpcEntriesAnswer({ entries: [{ parentId: null, type: 'message' }] })).toBeNull()
    const invalid = await readPiRpcTree(fakeConnection(() => ({ tree: null })))
    expect(invalid).toEqual({ ok: false, reason: 'invalid' })
    const unsupported = await readPiRpcTree(
      fakeConnection(() => {
        throw new Error('Unknown command: get_tree')
      })
    )
    expect(unsupported).toEqual({
      ok: false,
      reason: 'unsupported',
      message: 'Unknown command: get_tree'
    })
    const unavailable = await readPiRpcTree(
      fakeConnection(() => {
        throw new Error('Agent did not answer get_tree in time')
      })
    )
    expect(unavailable).toMatchObject({ ok: false, reason: 'unavailable' })
  })

  it('parses deeply nested trees without recursion overflow', () => {
    let node: unknown = {
      entry: { type: 'message', id: 'leaf', parentId: 'n' },
      children: []
    }
    for (let depth = 0; depth < 3_000; depth += 1) {
      node = {
        entry: { type: 'message', id: `n${depth}`, parentId: null },
        children: [node]
      }
    }
    const parsed = parsePiRpcTreeAnswer({ tree: [node], leafId: 'leaf' })
    expect(parsed?.tree).toHaveLength(1)
    expect(parsed?.leafId).toBe('leaf')
  })
})

describe('Pi RPC session tree state', () => {
  it('projects the leaf path and branch counts from get_tree', async () => {
    const connection = fakeConnection(() => ({
      tree: [
        {
          entry: { type: 'message', id: 'a', parentId: null },
          children: [
            { entry: { type: 'message', id: 'b', parentId: 'a' }, children: [] },
            {
              entry: { type: 'message', id: 'c', parentId: 'a' },
              children: [{ entry: { type: 'message', id: 'd', parentId: 'c' }, children: [] }]
            }
          ]
        }
      ],
      leafId: 'd'
    }))
    const state = await createTreeApi(connection, { version: '1.7.0' }).readState()
    expect(state.ok).toBe(true)
    if (!state.ok) {
      return
    }
    expect(state.value.summary).toMatchObject({
      leafId: 'd',
      activeBranch: [
        { id: 'a', parentId: null },
        { id: 'c', parentId: 'a' },
        { id: 'd', parentId: 'c' }
      ],
      stats: {
        entryCount: 4,
        activeEntryCount: 3,
        rootCount: 1,
        branchCount: 2,
        branchingNodeCount: 1
      }
    })
    expect(summarizePiRpcTreeAnswer({ tree: [], leafId: null }).activeBranch).toEqual([])
  })
})
