import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { callStructuredAgentSession } from '@/runtime/native-chat/requests/structured-agent-session-call'
import { structuredAgentSessionHostKey } from '@/runtime/native-chat/host-capabilities/structured-agent-session-host-capability'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { translate } from '@/i18n/i18n'
import { sessionTreeUnsupportedActionHint } from './session-tree-copy'
import { buildSessionTreeGraph } from './session-tree-graph'
import {
  SESSION_TREE_RPC_METHOD,
  normalizeSessionTreeActionOutcome,
  normalizeSessionTreeReadResult,
  resolveSessionTreeActions,
  sessionTreeActionErrorReason,
  sessionTreeActionParams,
  sessionTreeErrorReason,
  sessionTreeErrorMessage,
  sessionTreeReadParams
} from './session-tree-rpc-seam'
import type {
  PiRpcSessionTreeState,
  SessionTreeActionKind,
  SessionTreeActionOutcome,
  SessionTreeActions,
  SessionTreeSource,
  SessionTreeSourceStatus
} from './session-tree-types'

type Snapshot = {
  status: SessionTreeSourceStatus
  state: PiRpcSessionTreeState | null
  error: string | null
  unavailableReason: string | null
}

type PendingAction = { kind: SessionTreeActionKind; entryId: string }

const IDLE: Snapshot = { status: 'idle', state: null, error: null, unavailableReason: null }
const DISABLED_ACTIONS: SessionTreeActions = {
  selectLeaf: false,
  fork: false,
  rewind: false,
  setLabel: false
}

const piOnlyReason = (): string =>
  translate(
    'components.native-chat.sessionTree.piOnly',
    'The session tree is available for Pi chats only.'
  )
const treeUnsupportedReason = (): string =>
  translate(
    'components.native-chat.sessionTree.unsupportedNotice',
    'This Pi version does not expose the session tree. Update Pi to browse branches.'
  )

/**
 * Reads Engine B's Pi session tree over `agentSession.sessionTree` and performs tree actions.
 * Capability/version failures (old Pi, host without the method, non-Pi chat) settle into explicit
 * unsupported/unavailable states instead of throwing.
 */
export function usePiSessionTreeSource(input: {
  target: RuntimeClientTarget
  sessionId: string
  agent: string
  enabled: boolean
}): SessionTreeSource {
  const { target, sessionId, agent, enabled } = input
  const hostKey = structuredAgentSessionHostKey(target)
  const scopeKey = `${hostKey}\u0000${sessionId}\u0000${agent}`
  const [snapshot, setSnapshot] = useState<Snapshot>(IDLE)
  const [refreshing, setRefreshing] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [blockedActions, setBlockedActions] = useState<Set<SessionTreeActionKind>>(() => new Set())
  const [revision, setRevision] = useState(0)
  const targetRef = useRef(target)
  targetRef.current = target
  const requestRef = useRef(0)
  const scopeRef = useRef<string | null>(null)
  const pendingRef = useRef<PendingAction | null>(null)

  useEffect(() => {
    if (!enabled) {
      requestRef.current += 1
      scopeRef.current = null
      setRefreshing(false)
      setBlockedActions(new Set())
      setSnapshot(IDLE)
      return
    }
    if (agent !== 'pi') {
      requestRef.current += 1
      scopeRef.current = scopeKey
      setRefreshing(false)
      setSnapshot({
        status: 'unavailable',
        state: null,
        error: null,
        unavailableReason: piOnlyReason()
      })
      return
    }
    const scopeChanged = scopeRef.current !== scopeKey
    if (scopeChanged) {
      scopeRef.current = scopeKey
      setBlockedActions(new Set())
      setSnapshot({ status: 'loading', state: null, error: null, unavailableReason: null })
    }
    const seq = ++requestRef.current
    if (!scopeChanged) {
      setRefreshing(true)
    }
    void (async () => {
      try {
        const raw = await callStructuredAgentSession<unknown>(
          targetRef.current,
          SESSION_TREE_RPC_METHOD,
          sessionTreeReadParams(sessionId)
        )
        if (seq !== requestRef.current) {
          return
        }
        const normalized = normalizeSessionTreeReadResult(raw)
        if (normalized.kind === 'ready') {
          setSnapshot({
            status: 'ready',
            state: normalized.state,
            error: null,
            unavailableReason: null
          })
          return
        }
        if (normalized.kind === 'unsupported') {
          setSnapshot({
            status: 'unsupported',
            state: null,
            error: normalized.message,
            unavailableReason: normalized.message
          })
          return
        }
        if (normalized.kind === 'invalid') {
          setSnapshot({
            status: 'error',
            state: null,
            error: normalized.message,
            unavailableReason: null
          })
          return
        }
        setSnapshot((previous) =>
          previous.state
            ? { ...previous, status: 'ready', error: normalized.message }
            : {
                status: 'unavailable',
                state: null,
                error: null,
                unavailableReason: normalized.message
              }
        )
      } catch (error) {
        if (seq !== requestRef.current) {
          return
        }
        const reason = sessionTreeErrorReason(error)
        const message = sessionTreeErrorMessage(error)
        if (reason === 'unsupported') {
          setSnapshot({
            status: 'unsupported',
            state: null,
            error: message,
            unavailableReason: treeUnsupportedReason()
          })
          return
        }
        setSnapshot((previous) =>
          previous.state
            ? { ...previous, status: 'ready', error: message }
            : { status: 'error', state: null, error: message, unavailableReason: null }
        )
      } finally {
        if (seq === requestRef.current) {
          setRefreshing(false)
        }
      }
    })()
    return () => {
      requestRef.current += 1
    }
  }, [agent, enabled, hostKey, scopeKey, sessionId, revision])

  const graph = useMemo(
    () => (snapshot.state ? buildSessionTreeGraph(snapshot.state) : null),
    [snapshot.state]
  )
  const actions = useMemo<SessionTreeActions>(() => {
    if (snapshot.status !== 'ready') {
      return DISABLED_ACTIONS
    }
    const resolved = resolveSessionTreeActions(
      snapshot.state?.capabilities,
      snapshot.state?.actions
    )
    if (blockedActions.size === 0) {
      return resolved
    }
    return {
      selectLeaf: resolved.selectLeaf && !blockedActions.has('selectLeaf'),
      fork: resolved.fork && !blockedActions.has('fork'),
      rewind: resolved.rewind && !blockedActions.has('rewind'),
      setLabel: resolved.setLabel && !blockedActions.has('setLabel')
    }
  }, [blockedActions, snapshot.state, snapshot.status])
  const actionsRef = useRef(actions)
  actionsRef.current = actions

  const runAction = useCallback(
    async (
      kind: SessionTreeActionKind,
      entryId: string,
      label?: string | null
    ): Promise<SessionTreeActionOutcome> => {
      if (pendingRef.current) {
        return {
          ok: false,
          reason: 'failed',
          message: translate(
            'components.native-chat.sessionTree.busy',
            'Another session-tree action is still running.'
          )
        }
      }
      if (!actionsRef.current[kind]) {
        return { ok: false, reason: 'unsupported', message: sessionTreeUnsupportedActionHint(kind) }
      }
      const pending = { kind, entryId }
      pendingRef.current = pending
      setPendingAction(pending)
      try {
        const raw = await callStructuredAgentSession<unknown>(
          targetRef.current,
          SESSION_TREE_RPC_METHOD,
          sessionTreeActionParams(kind, sessionId, entryId, label)
        )
        const outcome = normalizeSessionTreeActionOutcome(kind, raw)
        if (!outcome.ok && outcome.reason === 'unsupported') {
          setBlockedActions((previous) => new Set(previous).add(kind))
        } else if (outcome.ok && !outcome.cancelled) {
          setRevision((value) => value + 1)
        }
        return outcome
      } catch (error) {
        if (sessionTreeActionErrorReason(kind, error) === 'unsupported') {
          setBlockedActions((previous) => new Set(previous).add(kind))
          return {
            ok: false,
            reason: 'unsupported',
            message: sessionTreeUnsupportedActionHint(kind)
          }
        }
        return { ok: false, reason: 'failed', message: sessionTreeErrorMessage(error) }
      } finally {
        pendingRef.current = null
        setPendingAction(null)
      }
    },
    [sessionId]
  )

  const selectLeaf = useCallback((entryId: string) => runAction('selectLeaf', entryId), [runAction])
  const fork = useCallback((entryId: string) => runAction('fork', entryId), [runAction])
  const rewind = useCallback((entryId: string) => runAction('rewind', entryId), [runAction])
  const setLabel = useCallback(
    (entryId: string, label: string | null) => runAction('setLabel', entryId, label),
    [runAction]
  )
  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  return {
    status: snapshot.status,
    graph,
    actions,
    unavailableReason: snapshot.unavailableReason,
    error: snapshot.status === 'loading' ? null : snapshot.error,
    pendingAction,
    refreshing,
    refresh,
    selectLeaf,
    fork,
    rewind,
    setLabel
  }
}
