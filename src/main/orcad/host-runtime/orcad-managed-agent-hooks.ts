import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { adoptLoginShellAgentHomes } from '../../agent-hooks/installation/agent-home-login-shell'
import { isAgentStatusHooksEnabled } from '../../../shared/agent-hook-listener/configuration/agent-status-hooks-setting'
import { reconcileStartupManagedAgentHooks } from '../../agent-hooks/installation/managed-agent-hook-startup'
import type { ProfilePreferences } from '../../persistence/loading-store/profile-preferences/profile-preferences'
import type { BackendServiceCleanup } from '../../backend/service-composition'
import type { AgentHookServer } from '../../agent-hooks/server/agent-hook-server'
import { installLocalHookRootEvidence } from '../../agent-hooks/observations/local-hook-root-evidence'
import { botToolRelay } from '../../bots/tool-relay/bot-tool-relay'
import { startMcpAgentFileSync } from '../../mcp-servers/agent-files/mcp-agent-file-sync'

export function startOrcadAgentHookServer(
  server: AgentHookServer,
  options: Parameters<AgentHookServer['start']>[0]
): Promise<void> {
  installLocalHookRootEvidence(server)
  return server.start(options)
}

export function stopOrcadAgentListeners(server: AgentHookServer): void {
  server.stop()
  botToolRelay.close()
}

export function startOrcadManagedAgentHooks(
  store: Pick<ProfilePreferences, 'getSettings' | 'onSettingsChanged'>,
  setStatusHooksEnabled: (enabled: boolean) => void,
  registerCleanup: (cleanup: BackendServiceCleanup) => void
): { readinessPublished: () => void } {
  const published = Promise.withResolvers<void>()
  let stopping = false
  const removeSettingsListener = store.onSettingsChanged((updates, settings) => {
    if ('agentStatusHooksEnabled' in updates) {
      setStatusHooksEnabled(isAgentStatusHooksEnabled(settings))
    }
  })
  registerCleanup(() => {
    stopping = true
    removeSettingsListener()
  })
  const getSettings = () => store.getSettings()
  const shouldHydrateShellPath = getAppEnvironment().isPackaged()
  void adoptLoginShellAgentHomes().then(() =>
    reconcileStartupManagedAgentHooks({
      getSettings,
      isQuitting: () => stopping,
      shouldHydrateShellPath
    })
  )
  void published.promise.then(() => registerCleanup(startMcpAgentFileSync()))
  return { readinessPublished: () => published.resolve() }
}
