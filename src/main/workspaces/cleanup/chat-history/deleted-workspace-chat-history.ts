import type { RuntimeStore } from '../../../runtime/construction/runtime-store-contract'
import {
  AI_VAULT_SCOPE_PATHS_MAX_COUNT,
  type AiVaultSession
} from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { listAiVaultSessions } from '../../../ai-vault/listing/cached-session-list'
import { classifySession, type SweptSession } from './swept-transcript-eligibility'
import { deleteHostAiVaultSessionsPermanently } from '../../../ai-vault/deletion/host-session-delete'
import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { readListedFolders, readWorkspaceParents } from './deleted-workspace-folders'
import {
  sweepGoneWorkspaceFolderGroups,
  type ChatHistorySweepResult,
  type GoneFolderGroupKeptCounts
} from './gone-workspace-folder-groups'
import {
  forgetHostNativeChats,
  listHostNativeChats,
  nativeChatWorkspaceFolder
} from './deleted-workspace-native-chats'
import { isChatStillIdleInGoneFolder } from './transcript-last-cwd'
import {
  buildChatHistorySweepSummary,
  logChatHistorySweepSummary,
  type ChatHistorySweepKeptCounts,
  type ChatHistorySweepSummary,
  type CodexRolloutDeleteKeptCounts
} from './chat-history-sweep-summary'

export type { ChatHistorySweepKeptCounts, ChatHistorySweepResult, ChatHistorySweepSummary }
export type ChatHistorySweepParts = {
  transcripts: ChatHistorySweepResult
  orcaChats: ChatHistorySweepResult
  resumeAfter?: string
}
export type ChatHistorySweepOptions = Pick<ChatHistorySweepDeps, 'resumeAfter' | 'budgetEndsAt'>
export type ChatHistoryTarget = Pick<AiVaultSession, 'agent' | 'filePath'>

export type ChatHistorySweepDeps = {
  store: RuntimeStore
  now: number
  signal?: AbortSignal
  listSessions: (scopePaths: string[], signal?: AbortSignal) => Promise<SweptSession[]>
  deleteSessions: (
    targets: ChatHistoryTarget[],
    shouldDelete: (target: ChatHistoryTarget) => Promise<boolean>,
    stillGone: () => Promise<boolean>
  ) => Promise<ChatHistorySweepResult>
  listNativeChats?: () => readonly AgentSessionRecord[]
  forgetNativeChats?: (
    chats: AgentSessionRecord[],
    shouldForget: (chat: AgentSessionRecord) => Promise<boolean>
  ) => Promise<ChatHistorySweepResult>
  isEnabled: () => boolean
  isOrcaChatsEnabled?: () => boolean
  codexKept?: CodexRolloutDeleteKeptCounts
  prepareTargets?: (targets: readonly ChatHistoryTarget[]) => Promise<void>
  onSummary?: (summary: ChatHistorySweepSummary) => void
  resumeAfter?: string
  budgetEndsAt?: number
  botsRoot?: string | null
}

async function listInScope(
  deps: ChatHistorySweepDeps,
  scopePaths: string[]
): Promise<SweptSession[]> {
  const sessions = new Map<string, SweptSession>()
  for (let start = 0; start < scopePaths.length; start += AI_VAULT_SCOPE_PATHS_MAX_COUNT) {
    deps.signal?.throwIfAborted()
    const batch = scopePaths.slice(start, start + AI_VAULT_SCOPE_PATHS_MAX_COUNT)
    for (const { agent, filePath, cwd, modifiedAt, executionHostId } of await deps.listSessions(
      batch,
      deps.signal
    )) {
      sessions.set(filePath, { agent, filePath, cwd, modifiedAt, executionHostId })
    }
  }
  return [...sessions.values()]
}

/** Deletes Orca chats and transcripts whose Orca workspace folder is gone. */
export async function sweepDeletedWorkspaceChatHistory(
  deps: ChatHistorySweepDeps
): Promise<ChatHistorySweepParts> {
  const result: ChatHistorySweepResult = { deleted: 0, failed: 0, freedBytes: 0 }
  const foldersStarted = performance.now()
  const listed = await readListedFolders(deps.store, deps.signal, deps.botsRoot)
  if (!listed.complete) {
    console.info('[workspace-cleanup] Chat history sweep skipped: listed folders incomplete')
    return deps.resumeAfter
      ? { transcripts: result, orcaChats: result, resumeAfter: deps.resumeAfter }
      : { transcripts: result, orcaChats: result }
  }
  const parents = await readWorkspaceParents(deps.store, listed, deps.signal, deps.botsRoot)
  if (parents.ids.size === 0) {
    if (deps.isEnabled()) {
      console.info('[workspace-cleanup] Chat history sweep skipped: no workspace parent folders')
    }
    return { transcripts: result, orcaChats: result }
  }
  const foldersMs = performance.now() - foldersStarted
  const { listNativeChats, forgetNativeChats, isOrcaChatsEnabled } = deps
  const nativeChats =
    listNativeChats && forgetNativeChats && isOrcaChatsEnabled?.()
      ? await sweepGoneWorkspaceFolderGroups(
          {
            store: deps.store,
            signal: deps.signal,
            listed,
            parentIds: parents.ids,
            botsRoot: deps.botsRoot,
            isEnabled: isOrcaChatsEnabled
          },
          listNativeChats().flatMap((record) => {
            const path = nativeChatWorkspaceFolder(record, deps.now, parents.botsRootPaths)
            return path ? [{ path, chat: record }] : []
          }),
          (_key, chats, stillGone) => forgetNativeChats(chats, stillGone)
        )
      : result
  const groupKept: GoneFolderGroupKeptCounts = {
    stillExists: 0,
    notInParent: 0,
    listedClaim: 0,
    stillAllowedFalse: 0
  }
  const kept = { idleGrace: 0, resumedElsewhere: 0, unreadable: 0 }
  const scope = { ...deps, listed, parentIds: parents.ids, kept: groupKept }
  const listStarted = performance.now()
  const sessions = deps.isEnabled() ? await listInScope(deps, parents.scopePaths) : []
  const listMs = Math.round(foldersMs + (performance.now() - listStarted))
  const transcriptsStarted = performance.now()
  const candidates: { path: string; chat: ChatHistoryTarget }[] = []
  for (const session of sessions) {
    if (!session.cwd) {
      continue
    }
    const status = classifySession(session, deps.now)
    if (status === 'sweepable') {
      candidates.push({
        path: session.cwd,
        chat: { agent: session.agent, filePath: session.filePath }
      })
    } else if (status === 'idleGrace') {
      kept.idleGrace += 1
    }
  }
  const transcripts = await sweepGoneWorkspaceFolderGroups(
    scope,
    candidates,
    (key, targets, stillGone) =>
      deps.deleteSessions(
        targets,
        async (target) =>
          (await isChatStillIdleInGoneFolder(target.filePath, key, Date.now())) && stillGone(),
        stillGone
      ),
    deps.prepareTargets ? (groups) => deps.prepareTargets?.(groups.flat()) : undefined
  )
  const transcriptsMs = Math.round(performance.now() - transcriptsStarted)
  if (deps.isEnabled()) {
    const summary = buildChatHistorySweepSummary({
      listed: sessions.length,
      transcripts,
      groupKept,
      ...kept,
      codexKept: deps.codexKept,
      listMs,
      transcriptsMs
    })
    ;(deps.onSummary ?? logChatHistorySweepSummary)(summary)
  }
  return transcripts.resumeAfter
    ? { transcripts, orcaChats: nativeChats, resumeAfter: transcripts.resumeAfter }
    : { transcripts, orcaChats: nativeChats }
}

/** The explicit backfill / sweep against this host's real session history. */
export function deleteChatHistoryOfDeletedWorkspaces(
  store: RuntimeStore,
  signal: AbortSignal,
  onlyOrcaChats?: ReadonlySet<string>,
  options?: ChatHistorySweepOptions
): Promise<ChatHistorySweepParts> {
  const now = Date.now()
  return sweepDeletedWorkspaceChatHistory({
    store,
    now,
    signal,
    ...options,
    listSessions: async (scopePaths, _listSignal) => {
      const listed = await listAiVaultSessions({
        scopePaths,
      })
      return listed.sessions
    },
    deleteSessions: async (targets, shouldDelete) =>
      targets.length > 0
        ? deleteHostAiVaultSessionsPermanently(targets, shouldDelete, signal)
        : { deleted: 0, failed: 0, freedBytes: 0 },
    listNativeChats: onlyOrcaChats
      ? () => listHostNativeChats().filter((chat) => onlyOrcaChats.has(chat.sessionId))
      : listHostNativeChats,
    forgetNativeChats: forgetHostNativeChats,
    isEnabled: () =>
      !onlyOrcaChats && store.getSettings().deleteAgentTranscriptsWithWorkspace === true,
    isOrcaChatsEnabled: () => store.getSettings().deleteOrcaChatsWithWorkspace === true
  })
}
