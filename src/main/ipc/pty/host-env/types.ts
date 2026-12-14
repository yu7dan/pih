import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import type { AgentProviderSessionMetadata } from '../../../../shared/agent-session/lifecycle/agent-session-resume'
import type { NetworkProxySettings } from '../../../../shared/network/network-proxy'
import type { WslHookRelayManager } from '../../../agent-hooks/wsl-relay/wsl-hook-relay-manager'

export type CodexAccountSelectionTarget = {
  runtime: 'host' | 'wsl'
  wslDistro?: string | null
}

export type CodexPaneHomeRoute = unknown

export type CodexSessionResumePreparation =
  | {
      outcome: 'resume'
      codexHomePath: string
      reconcileSharedRuntimeAuth?: boolean
      windowsRestartKeptOldAccount?: boolean
    }
  | {
      outcome: 'fresh'
      claimedCodexProvenance?: boolean
    }

export type ClaudeRuntimeAuthPreparation = {
  envPatch?: Record<string, string>
} | null

export type BuildPtyHostEnvOptions = {
  isPackaged: boolean
  resourcesPath?: string
  userDataPath: string
  selectedCodexHomePath: string | null
  skipCodexHomeEnv?: boolean
  stripInheritedOrcaCodexHome?: boolean
  launchCommand?: string
  launchAgent?: TuiAgent
  shellPath?: string
  isWsl?: boolean
  wslDistro?: string | null
  wslHookRelay?: WslHookRelayManager | null
  agentStatusHooksEnabled: boolean
  agentsOnPath?: ReadonlySet<TuiAgent>
  claudeSubagentNavigationEnabled?: boolean
  disabledTuiAgents?: Iterable<unknown> | null
  networkProxySettings?: NetworkProxySettings
  routeBrowserOpensToClient?: boolean
  deferGitConfigGuardToDaemon?: boolean
}

export type CodexHomeLaunchContext = {
  unavailableManagedHomePath?: string
  launchesCodex?: boolean
}

export type GetSelectedCodexHomePath = (
  target?: CodexAccountSelectionTarget,
  launchEnv?: NodeJS.ProcessEnv,
  launchContext?: CodexHomeLaunchContext
) => string | null | Promise<string | null>

export type PrepareCodexSessionResume = (args: {
  providerSession: AgentProviderSessionMetadata
  target: CodexAccountSelectionTarget
  launchEnv?: NodeJS.ProcessEnv
  useSelectedAccount?: boolean
  accountRestart?: {
    ptyId: string
    homeRoute?: CodexPaneHomeRoute
    allowIdlePreStopCheck?: boolean
    stop: () => Promise<void>
  }
}) => Promise<CodexSessionResumePreparation | null>

export type CodexHomePtySpawnedLifecycleArgs = {
  id: string
  codexHomePath: string | null
  reattached?: boolean
  reattachedHomeRoute?: CodexPaneHomeRoute | null
  launchEnv?: NodeJS.ProcessEnv
  startedAt?: Date
  startedSequence?: number
}

let ptyLifecycleSequence = 0

export function allocatePtyLifecycleSequence(): number {
  return ++ptyLifecycleSequence
}

export type PrepareClaudeAuth = (
  target?: CodexAccountSelectionTarget
) => Promise<ClaudeRuntimeAuthPreparation>
