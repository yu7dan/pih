import { inheritOmpLaunchEnvironment } from '../host-env/omp-launch-environment'
import { getAppEnvironment } from '../../../../shared/app-lifecycle/app-environment'
import type { OrcaRuntimeService } from '../../../runtime/orca-runtime'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { isAgentStatusHooksEnabled } from '../../../../shared/agent-hook-listener/configuration/agent-status-hooks-setting'
import { findWindowsPwshAsync } from '../../../providers/shell-launch/windows/powershell-launch-async'
import { LocalPtyProvider } from '../../../providers/local-pty/local-pty-provider'
import type { LocalPtyProviderOptions } from '../../../providers/local-pty/local-pty-provider-types'
import { runAsWslLaunchUserAct } from '../../../wsl/discovery/wsl-background-exec-gate'
import {
  addOrcaWslInteropEnv,
  stampWslOrchestrationCompatibilityHost
} from '../../../pty/shell-startup/wsl-orca-env'
import { buildPtyHostEnv } from '../host-env/assembly'
import { detectBareShellPluginAgentsOnPath } from '../../../agent-hooks/installation/bare-shell-plugin-agent-presence'
import { stampRuntimeSourceEnv } from '../../../../shared/remote-runtime/host-catalog/runtime-source-env'
import { getRuntimeSourceStamp } from '../../../runtime/hosts/platform-probe/host-descriptor'
import type { GetSelectedCodexHomePath } from '../host-env/types'
import { isCurrentPtyExit, ptyOwnership } from './ownership-state'
import { localProvider } from './registry'
import { clearProviderPtyState } from './state-cleanup'
import { visibleRendererPtys } from '../delivery/visibility-state'
import { ORCA_LAYOUT_OWNER_IS_MAIN } from '../../../../shared/workspace-layout/layout-owner-switch'
import {
  awaitWslAgentPluginGuestReadiness,
  loadWslHookRelayManager
} from '../../../agent-hooks/wsl-relay/lazy-wsl-hook-relay'

export function configureLocalPtyProvider(args: {
  runtime?: OrcaRuntimeService
  getSettings?: () => GlobalSettings
  getSelectedCodexHomePath?: GetSelectedCodexHomePath
  trustedTerminalHandleEnv: Set<string>
  invalidateHiddenRendererPtyTail?: (id: string) => void
}): void {
  if (!(localProvider instanceof LocalPtyProvider)) {
    return
  }
  const { runtime, getSettings, trustedTerminalHandleEnv } = args
  const buildLocalSpawnEnv: NonNullable<LocalPtyProviderOptions['buildSpawnEnv']> = async (
    id,
    baseEnv,
    ctx
  ) => {
    const ptySettings = getSettings?.()
    await inheritOmpLaunchEnvironment(baseEnv, {
      shellPath: ctx?.shellPath,
      explicitEnv: ctx?.explicitEnv,
      isWsl: ctx?.isWsl,
      launchAgent: ctx?.launchAgent,
      launchCommand: ctx?.command
    })
    await awaitWslAgentPluginGuestReadiness({
      settings: ptySettings,
      isWsl: ctx?.isWsl === true,
      distro: ctx?.wslDistro,
      codexHomePath: null,
      launchAgent: ctx?.launchAgent,
      launchCommand: ctx?.command
    })
    const agentStatusHooksEnabled = isAgentStatusHooksEnabled(ptySettings)
    const [agentsOnPath, wslHookRelay] = await Promise.all([
      agentStatusHooksEnabled
        ? detectBareShellPluginAgentsOnPath(ptySettings)
        : Promise.resolve(undefined),
      ctx?.isWsl === true && agentStatusHooksEnabled
        ? loadWslHookRelayManager()
        : Promise.resolve(null)
    ])
    const env = buildPtyHostEnv(id, baseEnv, {
      isPackaged: getAppEnvironment().isPackaged(),
      resourcesPath: process.resourcesPath,
      userDataPath: getAppEnvironment().getPath('userData'),
      selectedCodexHomePath: null,
      skipCodexHomeEnv: false,
      wslHookRelay,
      stripInheritedOrcaCodexHome: false,
      launchCommand: ctx?.command,
      launchAgent: ctx?.launchAgent,
      shellPath: ctx?.shellPath,
      isWsl: ctx?.isWsl,
      wslDistro: ctx?.wslDistro ?? null,
      agentStatusHooksEnabled,
      agentsOnPath,
      disabledTuiAgents: ptySettings?.disabledTuiAgents,
      networkProxySettings: ptySettings,
      routeBrowserOpensToClient: runtime?.shouldRelayTerminalBrowserOpens?.()
    })
    const requestedHandle = baseEnv.ORCA_TERMINAL_HANDLE
    const preAllocatedHandle =
      requestedHandle && trustedTerminalHandleEnv.has(requestedHandle)
        ? requestedHandle
        : runtime?.preAllocateHandleForPty(id)
    if (requestedHandle && requestedHandle !== preAllocatedHandle) {
      delete env.ORCA_TERMINAL_HANDLE
    }
    if (preAllocatedHandle) {
      env.ORCA_TERMINAL_HANDLE = preAllocatedHandle
    }
    stampWslOrchestrationCompatibilityHost(
      env,
      runtime?.getOrchestrationCompatibilityHostId?.(),
      ctx?.isWsl === true ? ctx.wslDistro : null
    )
    stampRuntimeSourceEnv(
      env,
      getRuntimeSourceStamp(runtime, getAppEnvironment().getPath('userData'))
    )
    if (ctx?.isWsl === true) {
      addOrcaWslInteropEnv(env)
    }
    return env
  }
  localProvider.configure({
    isHistoryEnabled: () => getSettings?.()?.terminalScopeHistoryByWorktree ?? true,
    getWindowsShell: () => getSettings?.()?.terminalWindowsShell,
    getDefaultShell: () => getSettings?.()?.terminalDefaultShell,
    getWindowsPowerShellImplementation: () =>
      getSettings ? (getSettings()?.terminalWindowsPowerShellImplementation ?? 'auto') : undefined,
    findPwsh: () => findWindowsPwshAsync(),
    buildSpawnEnv: (id, baseEnv, ctx) =>
      runAsWslLaunchUserAct(
        {
          isWsl: ctx?.isWsl === true,
          passiveRestore: ctx?.wslPassiveRestore === true,
          distro: ctx?.wslDistro
        },
        async () => buildLocalSpawnEnv(id, baseEnv, ctx)
      ),
    onSpawned: (id, incarnationId) => runtime?.onPtySpawned(id, incarnationId),
    onExit: (id, code, incarnationId, cause) => {
      if (!isCurrentPtyExit({ id, incarnationId })) {
        return
      }
      const viewShown = ORCA_LAYOUT_OWNER_IS_MAIN && visibleRendererPtys.has(id)
      args.invalidateHiddenRendererPtyTail?.(id)
      clearProviderPtyState(id, { exitProven: true })
      ptyOwnership.delete(id)
      runtime?.onPtyExit(id, code, incarnationId, {
        providerExitObserved: true,
        ...(viewShown ? { viewShown } : {}),
        ...(cause ? { cause } : {})
      })
    },
    onData: (id, data, timestamp, sequenceChars, transformed) =>
      runtime?.onPtyData(id, data, timestamp, sequenceChars ?? data.length, transformed)
  })
}
