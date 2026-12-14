import { resolveSetupAgentSequenceLaunchCommand } from '../../../../shared/agent-launch/startup/setup-agent-sequencing'
import {
  detectExplicitPiAgentKindFromCommand,
  isPiCompatibleAgentType
} from '../../../../shared/agent-launch/catalog/pi-agent-kind'
import { applyTerminalGitCredentialPromptGuard } from '../../../../shared/shell/launch/terminal-git-credential-guard'
import { agentHookServer } from '../../../agent-hooks/server/agent-hook-server'
import { getLoadedWslHookRelayManager } from '../../../agent-hooks/wsl-relay/lazy-wsl-hook-relay'
import { wslInteropHealthMonitor } from '../../../wsl/execution/wsl-interop-health'
import { piTitlebarExtensionService } from '../../../pi/managed-extensions/titlebar-extension-service'
import { prependOrcaCliDirToChildPath } from '../../../cli/launchers/orca-cli-child-path'
import { appendManagedAgentDirsToChildPath } from '../../../managed-agent-cli/managed-agent-cli-registry'
import { resolveTerminalBrowserCommand } from './terminal-browser-command'
import { getManagedWslCliDir, getWslCliCommandName } from '../../../cli/wsl/wsl-managed-cli'
import { stripLegacyTerminalShimEnv } from '../../../pty/shell-startup/legacy-terminal-shim-dir'
import { mergePersistedWindowsPath } from '../../../pty/environment/windows-environment-path'
import { buildConfiguredProxyEnv } from '../../../../shared/network/network-proxy'
import { isTuiAgentEnabled } from '../../../../shared/agent-launch/catalog/tui-agent-selection'
import type { BuildPtyHostEnvOptions } from './types'
import {
  clearPiAgentShadowEnv,
  exposePiManagedExtensionEnv,
  resolvePiAgentSourceDir
} from './pi-agent'
import { restoreOrStripOverlayEnv } from '../../../../shared/agent-launch/startup/agent-overlay-env'
import { AGENT_HOOK_RUNTIME_ENV_KEYS } from './spawn-env-keys'
import { applyRemoteViewerClipboardEnv } from './remote-viewer-clipboard-env'
import {
  LEGACY_ORCA_PI_CODING_AGENT_DIR_ENV,
  LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV,
  PIH_PI_CODING_AGENT_DIR_ENV,
  PIH_PI_SOURCE_AGENT_DIR_ENV,
  mirrorPiSourceAgentDir
} from '../../../../shared/agent-launch/environment/pih-agent-env'

/** Mutate host-local PTY environment only for local execution; SSH cannot use these loopback endpoints or filesystem paths. */
export function buildPtyHostEnv(
  id: string,
  baseEnv: Record<string, string>,
  opts: BuildPtyHostEnvOptions
): Record<string, string> {
  mergePersistedWindowsPath(baseEnv)
  Object.assign(baseEnv, buildConfiguredProxyEnv(opts.networkProxySettings))

  const launchCommandHint = resolveSetupAgentSequenceLaunchCommand(baseEnv, opts.launchCommand)
  const explicitPiAgentKind = isPiCompatibleAgentType(opts.launchAgent)
    ? opts.launchAgent
    : opts.launchAgent === undefined
      ? detectExplicitPiAgentKindFromCommand(launchCommandHint)
      : null

  // Unattended agents must fail instead of waiting on OS credential prompts.
  applyTerminalGitCredentialPromptGuard(baseEnv, {
    launchCommand: launchCommandHint,
    isUnattended: opts.launchAgent !== undefined,
    deferGitConfigGuardToHost: opts.deferGitConfigGuardToDaemon
  })

  const shouldInstallPiExtensions =
    opts.agentStatusHooksEnabled && isTuiAgentEnabled('pi', opts.disabledTuiAgents)
  const preexistingPiAgentDir = resolvePiAgentSourceDir(baseEnv, 'pi')

  for (const key of AGENT_HOOK_RUNTIME_ENV_KEYS) {
    delete baseEnv[key]
  }
  if (opts.agentStatusHooksEnabled) {
    Object.assign(baseEnv, agentHookServer.buildPtyEnv())
    const wslHookRelay =
      opts.isWsl === true ? (opts.wslHookRelay ?? getLoadedWslHookRelayManager()) : null
    if (opts.isWsl === true && wslHookRelay) {
      const distro = opts.wslDistro ?? null
      const wslLaunchKind = explicitPiAgentKind === 'pi' ? 'pi' : undefined
      wslHookRelay.ensureForDistro(distro, null, wslLaunchKind)
      const guestEndpoint = wslHookRelay.getGuestEndpointFilePath(distro)
      if (guestEndpoint) {
        baseEnv.ORCA_AGENT_HOOK_ENDPOINT = guestEndpoint
      }
    }
  }

  // Preserve the user's Pi config/session root; install only Orca-owned extension files.
  if (opts.agentStatusHooksEnabled) {
    clearPiAgentShadowEnv(baseEnv, 'pi')
    if (shouldInstallPiExtensions) {
      const piEnv = piTitlebarExtensionService.buildPtyEnv(id, preexistingPiAgentDir, 'pi', {
        materializeDefaultHome: explicitPiAgentKind === 'pi',
        cliOnPath: opts.agentsOnPath?.has('pi') === true
      })
      Object.assign(baseEnv, piEnv)
      exposePiManagedExtensionEnv(baseEnv, 'pi', piEnv)
    }
  } else {
    restoreOrStripOverlayEnv(baseEnv, {
      primary: 'PI_CODING_AGENT_DIR',
      overlay: PIH_PI_CODING_AGENT_DIR_ENV,
      source: PIH_PI_SOURCE_AGENT_DIR_ENV
    })
    restoreOrStripOverlayEnv(baseEnv, {
      primary: 'PI_CODING_AGENT_DIR',
      overlay: LEGACY_ORCA_PI_CODING_AGENT_DIR_ENV,
      source: LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV
    })
  }

  const wslHookRelay =
    opts.isWsl && opts.agentStatusHooksEnabled
      ? (opts.wslHookRelay ?? getLoadedWslHookRelayManager())
      : null
  if (wslHookRelay && explicitPiAgentKind === 'pi') {
    const guestPiDir = wslHookRelay.getGuestAgentPath(opts.wslDistro ?? null, 'pi')
    if (guestPiDir) {
      mirrorPiSourceAgentDir(baseEnv, guestPiDir)
    }
  }

  delete baseEnv.ORCA_WSL_CLI_DIR
  if (opts.isWsl) {
    wslInteropHealthMonitor.noteActivity(opts.wslDistro ?? null)
    baseEnv.ORCA_USER_DATA_PATH = opts.userDataPath
    baseEnv.ORCA_CLI_COMMAND = getWslCliCommandName(opts.isPackaged)
    const managedCliDir = getManagedWslCliDir(opts)
    if (managedCliDir) {
      baseEnv.ORCA_WSL_CLI_DIR = managedCliDir
    }
  } else {
    if (!opts.isPackaged) {
      baseEnv.ORCA_USER_DATA_PATH ??= opts.userDataPath
    }
    delete baseEnv.ORCA_CLI_COMMAND
  }
  const cliLauncher = prependOrcaCliDirToChildPath(baseEnv, {
    isPackaged: opts.isPackaged,
    userDataPath: opts.userDataPath,
    resourcesPath: opts.resourcesPath
  })
  appendManagedAgentDirsToChildPath(baseEnv)

  if (
    opts.routeBrowserOpensToClient === true &&
    baseEnv.BROWSER === undefined &&
    process.env.BROWSER === undefined
  ) {
    baseEnv.BROWSER = opts.isWsl
      ? getWslCliCommandName(opts.isPackaged)
      : resolveTerminalBrowserCommand(cliLauncher)
  }
  applyRemoteViewerClipboardEnv(baseEnv, {
    launchAgent: opts.launchAgent,
    viewerIsRemote: opts.routeBrowserOpensToClient === true
  })

  stripLegacyTerminalShimEnv(baseEnv, process.platform)
  return baseEnv
}
