import type { AgentProviderSessionMetadata } from '../../../../shared/agent-session/lifecycle/agent-session-resume'
import type { RuntimePtyController } from '../../../runtime/terminal/lifecycle/runtime-pty-controller-contract'
import type { RuntimePtySpawnState } from '../runtime/spawn-state'
import type { PrepareCodexResumeHomeArgs, PreparedCodexResumeHome } from './codex-resume'

type RuntimeCodexRestartEntry = {
  resumeOnSelectedAccount: boolean
  prepared?: PreparedCodexResumeHome | null
}

export function armRuntimeCodexAccountRestart(
  _paneKey: string,
  _entry: RuntimeCodexRestartEntry
): () => void {
  return () => {}
}

export const takeRuntimeCodexAccountRestart = (
  _paneKey: string | undefined
): RuntimeCodexRestartEntry | undefined => undefined

export const markRuntimeWindowsFallbackSpawn = (_ctx: RuntimePtySpawnState): void => {}

export const takeRuntimeWindowsFallbackSpawn = (_ctx: RuntimePtySpawnState): boolean => false

export function rememberWindowsFallbackLockProvenPty(_ptyId: string): void {}

export async function prepareWindowsCodexAccountRestart(args: {
  replacesPtyId: string
  resumeProviderSession: AgentProviderSessionMetadata | undefined
  command: string | undefined
  launchEnv?: NodeJS.ProcessEnv
  shareHistoryAcrossAccounts: boolean
  prepareCodexResumeHome: (args: PrepareCodexResumeHomeArgs) => PreparedCodexResumeHome | null
  beforeStop?: () => void
  stop: () => Promise<void>
  hasStopResult: () => boolean
}): Promise<{ prepared: PreparedCodexResumeHome | null; keptOldAccount?: boolean } | null> {
  await args.stop()
  return null
}

export async function stopAgentPaneWithOptionalCodexAccountPrep<Refusal extends string>(args: {
  ptyController: RuntimePtyController
  useCodexAccountPrep: boolean
  intentionalPtyStops: {
    mark: (
      ptyId: string,
      reason: 'replaced-resume' | 'replaced',
      inc: string | null
    ) => (s: boolean) => void
  }
  pty: { ptyId: string; worktreeId: string; incarnationId?: string | null }
  tabId: string
  leafId: string
  paneKey: string
  providerSession: AgentProviderSessionMetadata | null
  command: string | undefined
  launchEnv?: NodeJS.ProcessEnv
  checkBeforeStop: () => Refusal | null
}) {
  const { ptyController, pty, tabId, leafId, providerSession, checkBeforeStop } = args
  let preStopRefusal: Refusal | null = null
  let stopped = false
  let historyKept = false
  let releasePaneCreate: (() => void) | undefined
  const release = () => {
    releasePaneCreate?.()
  }
  const fail = (refusal: Refusal | 'busy' | 'stop_failed' | 'create_failed') => ({
    ok: false as const,
    refusal,
    stopped,
    historyKept,
    release
  })
  const okResult = () => ({
    ok: true as const,
    stopped: true as const,
    historyKept,
    release
  })
  const initialRefusal = checkBeforeStop()
  if (initialRefusal) {
    return fail(initialRefusal)
  }
  try {
    const refusal = checkBeforeStop()
    if (refusal) {
      preStopRefusal = refusal
      return fail(refusal)
    }
    releasePaneCreate = ptyController.claimStablePaneCreate?.({
      worktreeId: pty.worktreeId,
      connectionId: null,
      tabId,
      leafId
    })
    const settleStop = args.intentionalPtyStops.mark(
      pty.ptyId,
      providerSession ? 'replaced-resume' : 'replaced',
      pty.incarnationId ?? null
    )
    try {
      historyKept =
        (await ptyController.stopAndWait?.(pty.ptyId, { keepHistory: true }).catch(() => false)) ===
        true
      stopped = historyKept || (await ptyController.stopAndWait?.(pty.ptyId)) === true
    } finally {
      settleStop(stopped)
    }
    return stopped ? okResult() : fail(preStopRefusal ?? 'stop_failed')
  } catch (error) {
    release()
    throw error
  }
}
