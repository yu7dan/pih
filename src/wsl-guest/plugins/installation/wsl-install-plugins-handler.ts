// Cache host-shipped sources and install guest overlays without binding the hook listener.
import type { PluginOverlayManager } from '../overlays/plugin-overlay'
import { assertPluginSourceUnderByteCap } from './plugin-source-limit'
import {
  sanitizeWslHookInstanceKey,
  WSL_HOOK_RELAY_INSTANCE_ENV
} from '../../../shared/agent-hook-listener/transport/wsl-hook-relay-contract'

export type InstallPluginsResult = {
  installed: {
    opencode: boolean
    pi: boolean
  }
  overlayDirs: {
    pi?: string
  }
}

export type InstallPluginsHandler = (params: Record<string, unknown>) => InstallPluginsResult

export function createInstallPluginsHandler(
  pluginOverlay: PluginOverlayManager,
  env: NodeJS.ProcessEnv
): InstallPluginsHandler {
  return (params) => {
    const pi = params.piExtensionSource
    assertPluginSourceUnderByteCap('piExtensionSource', pi)
    pluginOverlay.setSources({ piExtensionSource: typeof pi === 'string' ? pi : undefined })
    let piDir: string | undefined
    // Materialize only the explicitly requested Pi agent. Bare shells must not create ~/.pi/agent.
    if (params.launchKind === 'pi' && typeof pi === 'string') {
      const result = pluginOverlay.materializePi(
        sanitizeWslHookInstanceKey(env[WSL_HOOK_RELAY_INSTANCE_ENV]) ?? 'wsl-pi',
        undefined,
        'pi',
        { materializeDefaultHome: true }
      )
      piDir = result?.sourceAgentDir
    }
    return {
      installed: {
        opencode: false,
        pi: pluginOverlay.hasPiSource('pi')
      },
      overlayDirs: {
        ...(piDir ? { pi: piDir } : {})
      }
    }
  }
}
