/**
 * Renderer mirror of Engine B's Pi RPC session-tree surface.
 * Source of truth (main): src/main/pi/rpc/tree/rpc-session-tree-*.ts,
 * rpc-session-adapter-tree.ts and pi-session-tree-entry-summary.ts (branch yu7dan/pih-wave3-packet-b).
 */

/** Pi RPC `get_tree` entry; loose parser keeps timestamp/message/summary fields. */
export type PiRpcTreeEntry = {
  id: string
  parentId: string | null
  type: string
  timestamp?: string | null
  [key: string]: unknown
}

export type PiRpcTreeNode = {
  entry: PiRpcTreeEntry
  children: PiRpcTreeNode[]
  label?: string
  labelTimestamp?: string
}

export type PiRpcTreeAnswer = {
  tree: PiRpcTreeNode[]
  leafId: string | null
}

export type PiRpcEntriesAnswer = {
  entries: PiRpcTreeEntry[]
  leafId: string | null
}

export type PiRpcTreeStats = {
  entryCount: number
  activeEntryCount: number
  rootCount: number
  branchCount: number
  branchingNodeCount: number
}

export type PiRpcTreeSummary = {
  leafId: string | null
  activeBranch: PiRpcTreeEntry[]
  stats: PiRpcTreeStats
}

/** Capability flags negotiated by Engine B (`negotiatePiRpcTreeCapabilities`), plus tree actions. */
export type PiRpcTreeCapabilities = {
  version?: string | null
  baseRpc?: boolean
  commands?: Record<string, boolean>
  tree?: boolean
  entries?: boolean
  forkMessages?: boolean
  fork?: boolean
  clone?: boolean
  switchSession?: boolean
  newSession?: boolean
  exportHtml?: boolean
  setSessionName?: boolean
  setLabel?: boolean
  selectLeaf?: boolean
  setLeaf?: boolean
  rewind?: boolean
}

/** Which tree actions the renderer may offer; resolved from capabilities or an explicit actions block. */
export type SessionTreeActions = {
  selectLeaf: boolean
  fork: boolean
  rewind: boolean
  setLabel: boolean
}

export type PiRpcSessionTreeState = PiRpcTreeAnswer & {
  summary?: PiRpcTreeSummary
  capabilities?: PiRpcTreeCapabilities
  actions?: Partial<SessionTreeActions>
}

export type PiRpcTreeErrorReason = 'unsupported' | 'invalid' | 'unavailable' | 'not-live'

export type PiRpcTreeResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: PiRpcTreeErrorReason; message?: string }

export type SessionTreeActionKind = 'selectLeaf' | 'fork' | 'rewind' | 'setLabel'

export type SessionTreeActionOutcome =
  | { ok: true; message?: string; cancelled?: boolean }
  | { ok: false; reason: 'unsupported' | 'failed'; message: string }

export type SessionTreeEntryKind =
  | 'user'
  | 'assistant'
  | 'tool'
  | 'system'
  | 'model'
  | 'thinking'
  | 'compaction'
  | 'branch-summary'
  | 'custom'
  | 'info'
  | 'other'

/** One flattened tree row, pre-order, with everything a row/detail view needs. */
export type SessionTreeRow = {
  id: string
  parentId: string | null
  depth: number
  kind: SessionTreeEntryKind
  entry: PiRpcTreeEntry
  label: string | null
  labelTimestamp: string | null
  /** One-line entry preview (message text, tool call, model, compaction summary...). */
  preview: string
  timestamp: string | null
  model: string | null
  thinkingLevel: string | null
  tokens: number
  costUsd: number
  isActive: boolean
  isLeaf: boolean
  isBranchPoint: boolean
  childCount: number
  hasChildren: boolean
  siblingIndex: number
  /** First entry below the nearest branch point, stable across a branch. */
  branchRootId: string
}

export type SessionTreeComparison = {
  commonAncestorId: string | null
  /** Entries after the common ancestor on the first node's path. */
  distanceFromA: number
  /** Entries after the common ancestor on the second node's path. */
  distanceFromB: number
  samePath: boolean
}

export type SessionTreeGraph = {
  rows: SessionTreeRow[]
  byId: Map<string, SessionTreeRow>
  childrenById: Map<string, string[]>
  rootIds: string[]
  activePathIds: Set<string>
  /** Root to leaf order. */
  activePath: string[]
  leafId: string | null
  /** Nodes carrying a label/bookmark, in row order. */
  labelIds: string[]
  stats: PiRpcTreeStats
  compare: (aId: string, bId: string) => SessionTreeComparison
}

export type SessionTreeSourceStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'unsupported'
  | 'unavailable'
  | 'error'

export type SessionTreeSource = {
  status: SessionTreeSourceStatus
  graph: SessionTreeGraph | null
  actions: SessionTreeActions
  /** Why the panel is disabled, when it is (old Pi, non-Pi chat, host without the method). */
  unavailableReason: string | null
  error: string | null
  pendingAction: { kind: SessionTreeActionKind; entryId: string } | null
  refreshing: boolean
  refresh: () => void
  selectLeaf: (entryId: string) => Promise<SessionTreeActionOutcome>
  fork: (entryId: string) => Promise<SessionTreeActionOutcome>
  rewind: (entryId: string) => Promise<SessionTreeActionOutcome>
  setLabel: (entryId: string, label: string | null) => Promise<SessionTreeActionOutcome>
}
