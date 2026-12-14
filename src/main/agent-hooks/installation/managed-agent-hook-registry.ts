import type { AgentHookInstallStatus } from '../../../shared/agent-hook-listener/configuration/agent-hook-types'
import type { HookInstallAgent } from '../../../shared/telemetry/schemas/telemetry-daemon-event-schemas'
import type { AgentLaunchProfileSettings } from '../../../shared/agent-launch/choices/tui-agent-launch-defaults'

export type ManagedAgentHookInstallOptions = {
  userInitiated?: boolean
  cliVersion?: string
  /** Re-checked by installers that await before writing, so a mid-install disable wins. */
  shouldContinue?: () => boolean
  /** The agents' launch settings, for an agent whose Arguments pick where it runs. */
  launchSettings?: AgentLaunchProfileSettings
}
export type ManagedAgentHookInstaller = readonly [
  HookInstallAgent,
  (
    options?: ManagedAgentHookInstallOptions
  ) => AgentHookInstallStatus | Promise<AgentHookInstallStatus>
]
export type ManagedAgentHookScriptRefresher = readonly [HookInstallAgent, () => Promise<void>]
export type ManagedAgentHookRemover = readonly [
  HookInstallAgent,
  (
    options?: Pick<ManagedAgentHookInstallOptions, 'launchSettings'>
  ) => AgentHookInstallStatus | Promise<AgentHookInstallStatus>
]
export type ManagedAgentHookAsyncRemover = readonly [
  HookInstallAgent,
  () => Promise<AgentHookInstallStatus>
]
export type ManagedAgentHookStatusReader = readonly [
  HookInstallAgent,
  () => AgentHookInstallStatus | Promise<AgentHookInstallStatus>
]

export const MANAGED_AGENT_HOOK_INSTALLERS: readonly ManagedAgentHookInstaller[] = []

export const MANAGED_AGENT_HOOK_SCRIPT_REFRESHERS: readonly ManagedAgentHookScriptRefresher[] = []

export const MANAGED_AGENT_HOOK_REMOVERS: readonly ManagedAgentHookRemover[] = []

export const MANAGED_AGENT_HOOK_ASYNC_REMOVERS: readonly ManagedAgentHookAsyncRemover[] = []

export const MANAGED_AGENT_HOOK_STATUS_READERS: readonly ManagedAgentHookStatusReader[] = []
