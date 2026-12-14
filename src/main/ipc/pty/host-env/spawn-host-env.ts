import type { AgentProviderSessionMetadata } from '../../../../shared/agent-session/lifecycle/agent-session-resume'
import { getAppEnvironment } from '../../../../shared/app-lifecycle/app-environment'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { stampRuntimeSourceEnv } from '../../../../shared/remote-runtime/host-catalog/runtime-source-env'
import { SETUP_AGENT_SEQUENCE_SETUP_SCRIPT_ENV } from '../../../../shared/agent-launch/startup/setup-agent-sequencing'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent-config'
import { addWslEnvKeys } from '../../../../shared/shell/wsl/wsl-env'
import { isAgentStatusHooksEnabled } from '../../../../shared/agent-hook-listener/configuration/agent-status-hooks-setting'
import {
  awaitWslAgentPluginGuestReadiness,
  loadWslHookRelayManager
} from '../../../agent-hooks/wsl-relay/lazy-wsl-hook-relay'
import { isSafePtySessionId } from '../../../daemon/sessions/pty-session-id'
import type { IPtyProvider } from '../../../providers/pty/provider-contract'
import { stampWslOrchestrationCompatibilityHost } from '../../../pty/shell-startup/wsl-orca-env'
import { getRuntimeSourceStamp } from '../../../runtime/hosts/platform-probe/host-descriptor'
import type { OrcaRuntimeService } from '../../../runtime/orca-runtime'
import { buildPtyHostEnv } from './assembly'
import { detectBareShellPluginAgentsOnPath } from '../../../agent-hooks/installation/bare-shell-plugin-agent-presence'
import { runAsWslLaunchUserAct } from '../../../wsl/discovery/wsl-background-exec-gate'
import { shouldSkipCodexHomeEnvForWindowsShell } from './codex-home'
import type {
  CodexResumeLaunch,
  PrepareCodexResumeHomeArgs,
  PreparedCodexResumeHome
} from './codex-resume'
import { inheritOmpLaunchEnvironment } from './omp-launch-environment'
import { promoteAgentTeamsShimPath } from './path'
import type {
  CodexAccountSelectionTarget,
  CodexSessionResumePreparation,
  GetSelectedCodexHomePath
} from './types'
import { clearProviderPtyState } from '../provider/state-cleanup'

export type PtySpawnCodexResumeDeps = {
  prepareCodexResumeHome: (args: PrepareCodexResumeHomeArgs) => PreparedCodexResumeHome | null
  resolveCodexResumeLaunch: (
    command: string | undefined,
    prepared: PreparedCodexResumeHome
  ) => Promise<CodexResumeLaunch>
  noCodexResumeLaunch: (command: string | undefined) => CodexResumeLaunch
  reconcileSharedRuntimeResumeHome: (
    resumeHome: Extract<CodexSessionResumePreparation, { outcome: 'resume' }>,
    resolveCurrent: () => string | null | Promise<string | null>
  ) => Promise<string>
  stripSequencedStartupResumeArgv: <T extends Record<string, string> | undefined>(
    env: T,
    launch: CodexResumeLaunch
  ) => T
}

export type PtySpawnHostEnv = {
  codexResumeLaunch: CodexResumeLaunch
  launchCommand: string | undefined
  baseEnv: Record<string, string> | undefined
  env: Record<string, string> | undefined
  selectedCodexHomePath: string | null
  codexResumeHomeSelected: boolean
  skipCodexHomeEnv: boolean
  stripInheritedOrcaCodexHome: boolean
}

type PtySpawnHostEnvArgs = {
  launchAgent: TuiAgent | undefined
  command: string | undefined
  resumeProviderSession: AgentProviderSessionMetadata | undefined
  env: Record<string, string> | undefined
  cwd: string | undefined
  shellOverride: string | undefined
  expectedWslDistro: string | null
  codexSelectionTarget: CodexAccountSelectionTarget
  preAdopted: boolean
  isDaemonHostSpawn: boolean
  sessionId: string | undefined
  callerNamedSession: boolean
  mintedSessionId: boolean
  resumeOnSelectedAccount: boolean
  emptySessionIdSkipsHostEnv: boolean
  wslPassiveRestore?: boolean
  requestedAgentTeamsPath: string | undefined
  provider: IPtyProvider
  deps: PtySpawnCodexResumeDeps & {
    runtime?: OrcaRuntimeService
    getSettings?: () => GlobalSettings | undefined
    getSelectedCodexHomePath?: GetSelectedCodexHomePath
  }
  mark?: (phase: string) => void
}

export async function resolvePtySpawnHostEnv(args: PtySpawnHostEnvArgs): Promise<PtySpawnHostEnv> {
  const target = args.codexSelectionTarget
  return runAsWslLaunchUserAct(
    {
      isWsl: target.runtime === 'wsl',
      passiveRestore: args.wslPassiveRestore === true,
      distro: args.expectedWslDistro || target.wslDistro?.trim() || null
    },
    () => resolvePtySpawnHostEnvForAct(args)
  )
}

async function resolvePtySpawnHostEnvForAct(args: PtySpawnHostEnvArgs): Promise<PtySpawnHostEnv> {
  const { deps, codexSelectionTarget: target } = args
  const codexResumeLaunch = deps.noCodexResumeLaunch(args.preAdopted ? undefined : args.command)
  args.mark?.('codex_resume')
  const launchCommand = codexResumeLaunch.command
  const baseEnv = args.env
  args.mark?.('codex_home')
  const isWsl = shouldSkipCodexHomeEnvForWindowsShell(args.shellOverride, args.cwd)
  const ptySettings = args.isDaemonHostSpawn ? deps.getSettings?.() : undefined
  const hostEnv: PtySpawnHostEnv = {
    codexResumeLaunch,
    launchCommand,
    baseEnv,
    env: baseEnv,
    selectedCodexHomePath: null,
    codexResumeHomeSelected: false,
    skipCodexHomeEnv: false,
    stripInheritedOrcaCodexHome: false
  }
  const sessionId = args.sessionId
  if (
    !args.isDaemonHostSpawn ||
    args.preAdopted ||
    (args.emptySessionIdSkipsHostEnv && !sessionId)
  ) {
    return hostEnv
  }
  if (sessionId === undefined) {
    throw new Error('Invariant violation: daemon spawn without sessionId')
  }
  if (!isSafePtySessionId(sessionId, getAppEnvironment().getPath('userData'))) {
    throw new Error('Invalid PTY session id')
  }
  const wslDistro = target.runtime === 'wsl' ? args.expectedWslDistro : null
  const env = { ...baseEnv }
  try {
    await inheritOmpLaunchEnvironment(env, {
      isWsl,
      launchAgent: args.launchAgent,
      launchCommand
    })
    await awaitWslAgentPluginGuestReadiness({
      settings: ptySettings,
      isWsl,
      distro: wslDistro,
      codexHomePath: null,
      launchAgent: isTuiAgent(args.launchAgent) ? args.launchAgent : undefined,
      launchCommand
    })
    const agentStatusHooksEnabled = isAgentStatusHooksEnabled(ptySettings)
    const [agentsOnPath, wslHookRelay] = await Promise.all([
      agentStatusHooksEnabled
        ? detectBareShellPluginAgentsOnPath(ptySettings)
        : Promise.resolve(undefined),
      isWsl && agentStatusHooksEnabled ? loadWslHookRelayManager() : Promise.resolve(null)
    ])
    buildPtyHostEnv(sessionId, env, {
      isPackaged: getAppEnvironment().isPackaged(),
      resourcesPath: process.resourcesPath,
      userDataPath: getAppEnvironment().getPath('userData'),
      selectedCodexHomePath: null,
      skipCodexHomeEnv: false,
      wslHookRelay,
      stripInheritedOrcaCodexHome: false,
      launchCommand,
      launchAgent: isTuiAgent(args.launchAgent) ? args.launchAgent : undefined,
      shellPath: args.shellOverride,
      isWsl,
      wslDistro,
      agentStatusHooksEnabled,
      agentsOnPath,
      disabledTuiAgents: ptySettings?.disabledTuiAgents,
      networkProxySettings: ptySettings,
      routeBrowserOpensToClient: deps.runtime?.shouldRelayTerminalBrowserOpens?.(),
      deferGitConfigGuardToDaemon:
        args.provider.supportsGitCredentialGuardHost?.(sessionId) === true
    })
    stampWslOrchestrationCompatibilityHost(
      env,
      deps.runtime?.getOrchestrationCompatibilityHostId?.(),
      wslDistro
    )
    stampRuntimeSourceEnv(
      env,
      getRuntimeSourceStamp(deps.runtime, getAppEnvironment().getPath('userData'))
    )
    promoteAgentTeamsShimPath(env, args.requestedAgentTeamsPath)
    if (process.platform === 'win32' && env[SETUP_AGENT_SEQUENCE_SETUP_SCRIPT_ENV]) {
      addWslEnvKeys(env, [SETUP_AGENT_SEQUENCE_SETUP_SCRIPT_ENV])
    }
  } catch (err) {
    if (args.mintedSessionId) {
      clearProviderPtyState(sessionId)
    }
    throw err
  }
  return { ...hostEnv, env }
}
