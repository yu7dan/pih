import { translate } from '@/i18n/i18n'
import { treeFromEntries } from './session-tree-tree-from-entries'
import { asRecord, normalizeTreeLabel, stringField } from './session-tree-entry'
import type {
  PiRpcSessionTreeState,
  PiRpcTreeCapabilities,
  PiRpcTreeNode,
  SessionTreeActionKind,
  SessionTreeActionOutcome,
  SessionTreeActions
} from './session-tree-types'

/**
 * Engine B wire seam: one RPC (`agentSession.sessionTree`) with a discriminated `action` payload,
 * matching `StructuredAgentSessionTreeParams` (src/shared/rpc-contract/structured-agent-session).
 * Landed actions on yu7dan/pih-wave3-packet-b: state, entries, forkMessages, fork, clone,
 * switchSession, newSession, exportHtml, setSessionName.
 * Renderer-only extension actions still needed from Engine B so branch switch, rewind and labels
 * work end to end: `selectLeaf` (Pi set leaf), `rewind`, `setLabel` (Pi set_label). Until the
 * union accepts them the hook disables those actions after the host refuses them.
 */
export const SESSION_TREE_RPC_METHOD = 'agentSession.sessionTree'

export const SESSION_TREE_RPC_ACTIONS = {
  read: 'state',
  selectLeaf: 'selectLeaf',
  fork: 'fork',
  rewind: 'rewind',
  setLabel: 'setLabel'
} as const

export function sessionTreeReadParams(sessionId: string): Record<string, unknown> {
  return { action: SESSION_TREE_RPC_ACTIONS.read, sessionId }
}

export function sessionTreeActionParams(
  kind: SessionTreeActionKind,
  sessionId: string,
  entryId: string,
  label?: string | null
): Record<string, unknown> {
  const base = { action: SESSION_TREE_RPC_ACTIONS[kind], sessionId, entryId }
  return kind === 'setLabel' ? { ...base, label: label ?? null } : base
}

const MAX_TREE_NODES = 200_000

export type SessionTreeReadNormalized =
  | { kind: 'ready'; state: PiRpcSessionTreeState }
  | { kind: 'unsupported' | 'invalid' | 'unavailable'; message: string }

function normalizeEntry(raw: unknown): PiRpcTreeNode['entry'] | null {
  const record = asRecord(raw)
  const id = stringField(record, 'id')
  const type = stringField(record, 'type')
  if (!record || !id || !type) {
    return null
  }
  const parentId =
    typeof record.parentId === 'string' && record.parentId.length > 0 ? record.parentId : null
  return { ...record, id, type, parentId }
}

function normalizeTreeNodes(rawNodes: readonly unknown[]): PiRpcTreeNode[] | null {
  const roots: PiRpcTreeNode[] = []
  const stack: { raw: unknown; children: PiRpcTreeNode[] }[] = []
  for (let index = rawNodes.length - 1; index >= 0; index -= 1) {
    stack.push({ raw: rawNodes[index], children: roots })
  }
  let budget = MAX_TREE_NODES
  while (stack.length > 0) {
    if (budget <= 0) {
      return null
    }
    const current = stack.pop()!
    const record = asRecord(current.raw)
    const entry = normalizeEntry(record?.entry)
    if (!record || !entry) {
      continue
    }
    const node: PiRpcTreeNode = { entry, children: [] }
    const label = normalizeTreeLabel(typeof record.label === 'string' ? record.label : null)
    if (label !== null) {
      node.label = label
    }
    if (typeof record.labelTimestamp === 'string') {
      node.labelTimestamp = record.labelTimestamp
    }
    budget -= 1
    current.children.push(node)
    const children = Array.isArray(record.children) ? record.children : []
    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push({ raw: children[index], children: node.children })
    }
  }
  return roots
}

function normalizeEntries(rawEntries: readonly unknown[]): PiRpcSessionTreeState['tree'] {
  const entries = rawEntries
    .map(normalizeEntry)
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
  return treeFromEntries(entries, null).tree
}

/** Tolerant reader for Engine B's `{ ok, value }` envelopes and direct state payloads. */
export function normalizeSessionTreeReadResult(raw: unknown): SessionTreeReadNormalized {
  const outer = asRecord(raw)
  if (!outer) {
    return {
      kind: 'invalid',
      message: translate(
        'components.native-chat.sessionTree.invalid',
        'Pi returned an unreadable session tree.'
      )
    }
  }
  if (outer.ok === false) {
    const reason = stringField(outer, 'reason')
    const message = stringField(outer, 'message')
    if (reason === 'unsupported') {
      return {
        kind: 'unsupported',
        message:
          message ??
          translate(
            'components.native-chat.sessionTree.unsupportedNotice',
            'This Pi version does not expose the session tree. Update Pi to browse branches.'
          )
      }
    }
    return {
      kind: reason === 'invalid' ? 'invalid' : 'unavailable',
      message:
        message ??
        translate(
          'components.native-chat.sessionTree.unavailable',
          'The session tree is not available for this chat.'
        )
    }
  }
  const unwrapped = outer.ok === true && asRecord(outer.value) ? asRecord(outer.value)! : outer
  const payload = asRecord(unwrapped.state) ?? unwrapped
  const leafId =
    typeof payload.leafId === 'string' && payload.leafId.length > 0 ? payload.leafId : null
  let tree: PiRpcTreeNode[] | null = null
  if (Array.isArray(payload.tree)) {
    tree = normalizeTreeNodes(payload.tree)
  } else if (Array.isArray(payload.entries)) {
    tree = normalizeEntries(payload.entries)
  }
  if (tree === null) {
    return {
      kind: 'invalid',
      message: translate(
        'components.native-chat.sessionTree.invalid',
        'Pi returned an unreadable session tree.'
      )
    }
  }
  const capabilities =
    asRecord(outer.capabilities) ??
    asRecord(unwrapped.capabilities) ??
    asRecord(payload.capabilities)
  const actions = asRecord(outer.actions) ?? asRecord(payload.actions)
  const state: PiRpcSessionTreeState = {
    tree,
    leafId,
    ...(capabilities ? { capabilities: capabilities as PiRpcTreeCapabilities } : {}),
    ...(actions ? { actions: actions as Partial<SessionTreeActions> } : {})
  }
  return { kind: 'ready', state }
}

/** Missing flags fall back to the shared tree gate; a host that reports no capabilities supports actions. */
export function resolveSessionTreeActions(
  capabilities?: PiRpcTreeCapabilities,
  explicit?: Partial<SessionTreeActions>
): SessionTreeActions {
  const capsReported = capabilities !== undefined
  const capFlag = (value: boolean | undefined): boolean | undefined =>
    typeof value === 'boolean' ? value : undefined
  const fallback = capsReported ? capabilities?.tree === true : true
  const resolve = (action: SessionTreeActionKind, ...flags: (boolean | undefined)[]): boolean => {
    const explicitValue = explicit?.[action]
    if (typeof explicitValue === 'boolean') {
      return explicitValue
    }
    for (const flag of flags) {
      if (typeof flag === 'boolean') {
        return flag
      }
    }
    return fallback
  }
  return {
    selectLeaf: resolve(
      'selectLeaf',
      capFlag(capabilities?.selectLeaf),
      capFlag(capabilities?.setLeaf)
    ),
    fork: resolve('fork', capFlag(capabilities?.fork)),
    rewind: resolve('rewind', capFlag(capabilities?.rewind)),
    setLabel: resolve('setLabel', capFlag(capabilities?.setLabel))
  }
}

const UNSUPPORTED_ERROR =
  /unknown (command|method)|method[_ ]not[_ ]found|not supported|unsupported|not implemented|no such method/i

export function sessionTreeErrorReason(error: unknown): 'unsupported' | 'failed' {
  const code = asRecord(error)?.code
  if (code === 'method_not_found') {
    return 'unsupported'
  }
  const message = error instanceof Error ? error.message : String(error)
  return UNSUPPORTED_ERROR.test(message) ? 'unsupported' : 'failed'
}

export function sessionTreeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Accepts Engine B `PiRpcTreeResult`, host mutation envelopes, Pi cancelled answers or void. */
export function normalizeSessionTreeActionOutcome(
  kind: SessionTreeActionKind,
  raw: unknown
): SessionTreeActionOutcome {
  const record = asRecord(raw)
  if (!record) {
    return { ok: true }
  }
  if (record.ok === false) {
    const reason = stringField(record, 'reason')
    const message = stringField(record, 'message')
    if (reason === 'unsupported') {
      return {
        ok: false,
        reason: 'unsupported',
        message:
          message ??
          translate(
            'components.native-chat.sessionTree.actionUnsupported',
            'This Pi version does not support that session-tree action.'
          )
      }
    }
    return {
      ok: false,
      reason: 'failed',
      message:
        message ??
        translate(
          'components.native-chat.sessionTree.actionFailed',
          'The session-tree action failed.'
        )
    }
  }
  if (record.ok === true && asRecord(record.value)) {
    return normalizeSessionTreeActionOutcome(kind, record.value)
  }
  const message = stringField(record, 'message') ?? undefined
  const cancelled = record.cancelled === true
  // A fork answer's `text` is the forked prompt, not status copy; the panel words the success itself.
  return { ok: true, ...(message ? { message } : {}), ...(cancelled ? { cancelled: true } : {}) }
}

/** Optional tree actions (not yet in every host union) fail as invalid_argument; treat as unsupported. */
export function sessionTreeActionErrorReason(
  kind: SessionTreeActionKind,
  error: unknown
): 'unsupported' | 'failed' {
  if (sessionTreeErrorReason(error) === 'unsupported') {
    return 'unsupported'
  }
  if (kind !== 'fork') {
    const code = asRecord(error)?.code
    if (code === 'invalid_argument' || code === 'bad_request' || code === 'method_not_found') {
      return 'unsupported'
    }
  }
  return 'failed'
}
