import { defineFixture } from '../../../component-fixtures/component-fixture'
import { SessionTreePanel } from './SessionTreePanel'
import { buildSessionTreeGraph } from './session-tree-graph'
import type {
  PiRpcTreeAnswer,
  SessionTreeActionKind,
  SessionTreeActionOutcome,
  SessionTreeSource
} from './session-tree-types'

const ANSWER: PiRpcTreeAnswer = {
  tree: [
    {
      entry: {
        id: 'u1',
        parentId: null,
        type: 'message',
        timestamp: '2026-01-01T09:00:00.000Z',
        message: { role: 'user', content: 'Outline the migration plan for the session store.' }
      },
      children: [
        {
          entry: {
            id: 'a1',
            parentId: 'u1',
            type: 'message',
            timestamp: '2026-01-01T09:00:08.000Z',
            message: {
              role: 'assistant',
              content: 'I will inspect the store, then split the migration into two passes.',
              model: 'pi-1'
            },
            usage: { totalTokens: 1840, cost: { total: 0.014 } }
          },
          label: 'Baseline plan',
          labelTimestamp: '2026-01-01T09:01:00.000Z',
          children: [
            {
              entry: {
                id: 'm1',
                parentId: 'a1',
                type: 'model_change',
                timestamp: '2026-01-01T09:02:00.000Z',
                provider: 'anthropic',
                modelId: 'pi-1'
              },
              children: [
                {
                  entry: {
                    id: 'a2',
                    parentId: 'm1',
                    type: 'message',
                    timestamp: '2026-01-01T09:03:00.000Z',
                    message: {
                      role: 'assistant',
                      content: 'Pass one moves reads behind the adapter.',
                      model: 'pi-1'
                    }
                  },
                  children: [],
                  label: 'Cut point',
                  labelTimestamp: '2026-01-01T09:03:30.000Z'
                }
              ]
            }
          ]
        },
        {
          entry: {
            id: 'c1',
            parentId: 'u1',
            type: 'branch_summary',
            timestamp: '2026-01-01T09:05:00.000Z',
            summary: 'Tried a dual-write branch and abandoned it for read-first.'
          },
          children: [
            {
              entry: {
                id: 't1',
                parentId: 'c1',
                type: 'thinking_level_change',
                timestamp: '2026-01-01T09:06:00.000Z',
                thinkingLevel: 'high'
              },
              children: [
                {
                  entry: {
                    id: 'a3',
                    parentId: 't1',
                    type: 'message',
                    timestamp: '2026-01-01T09:07:00.000Z',
                    message: {
                      role: 'assistant',
                      content: 'Let me compare the dual-write latency before deciding.'
                    }
                  },
                  children: []
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  leafId: 'a2'
}

const ok = async (): Promise<SessionTreeActionOutcome> => ({ ok: true })
const source = (overrides: Partial<SessionTreeSource> = {}): SessionTreeSource => ({
  status: 'ready',
  graph: buildSessionTreeGraph(ANSWER),
  actions: { selectLeaf: true, fork: true, rewind: true, setLabel: true },
  unavailableReason: null,
  error: null,
  pendingAction: null,
  refreshing: false,
  refresh: () => {},
  selectLeaf: ok,
  fork: ok,
  rewind: ok,
  setLabel: ok,
  ...overrides
})

function Frame({
  children,
  width = 360
}: {
  children: React.ReactNode
  width?: number
}): React.JSX.Element {
  return (
    <div className="bg-chat-pane p-3" style={{ width }}>
      <div className="h-[520px] overflow-hidden rounded-lg border border-border">{children}</div>
    </div>
  )
}

export const branches = defineFixture({
  width: 384,
  render: () => (
    <Frame>
      <SessionTreePanel source={source()} />
    </Frame>
  )
})

export const sideBranchSelected = defineFixture({
  width: 384,
  render: () => (
    <Frame>
      <SessionTreePanel source={source()} />
    </Frame>
  ),
  interact: (frame) => {
    const row = frame.querySelector<HTMLElement>('[data-row-id="c1"]')
    row?.click()
  }
})

export const labelPopover = defineFixture({
  width: 384,
  render: () => (
    <Frame>
      <SessionTreePanel source={source()} />
    </Frame>
  ),
  interact: async (frame) => {
    frame.querySelector<HTMLElement>('[data-row-id="a1"]')?.click()
    await new Promise((resolve) => setTimeout(resolve, 80))
    frame
      .querySelector<HTMLButtonElement>('button[aria-label="Edit label: Baseline plan"]')
      ?.click()
  }
})

export const pendingFork = defineFixture({
  width: 384,
  render: () => (
    <Frame>
      <SessionTreePanel
        source={source({ pendingAction: { kind: 'fork' as SessionTreeActionKind, entryId: 'a1' } })}
      />
    </Frame>
  ),
  interact: (frame) => {
    frame.querySelector<HTMLElement>('[data-row-id="a1"]')?.click()
  }
})

export const unsupportedPi = defineFixture({
  width: 384,
  render: () => (
    <Frame>
      <SessionTreePanel
        source={source({
          status: 'unsupported',
          graph: null,
          actions: { selectLeaf: false, fork: false, rewind: false, setLabel: false },
          unavailableReason:
            'This Pi version does not expose the session tree. Update Pi to browse branches.',
          error: 'Unknown command: get_tree'
        })}
      />
    </Frame>
  )
})

export const empty = defineFixture({
  width: 384,
  render: () => (
    <Frame>
      <SessionTreePanel
        source={source({ graph: buildSessionTreeGraph({ tree: [], leafId: null }) })}
      />
    </Frame>
  )
})

/** Prism theme skin: the panel's material tokens on a scoped preset palette. */
export const obsidianDark = defineFixture({
  width: 384,
  render: () => (
    <div data-pih-theme-scope data-pih-theme="obsidian-dark" className="dark bg-background p-3">
      <div className="h-[520px] overflow-hidden rounded-lg border border-border">
        <SessionTreePanel source={source()} />
      </div>
    </div>
  )
})
