import type { SFTPWrapper } from 'ssh2'
import type {
  AgentHookInstallStatus,
  AgentHookTarget
} from '../../../shared/agent-hook-listener/configuration/agent-hook-types'

export type RemoteManagedHookInstallOptions = {
  codexHomeDir?: string
  deferTrustUntilConfigToml?: boolean
  grokHomeDir?: string
  kiroHomeDir?: string
  claudeVersion?: string
  signal?: AbortSignal
  agents?: readonly AgentHookTarget[]
}

type RemoteManagedHookInstaller = readonly [
  AgentHookInstallStatus['agent'],
  (
    sftp: SFTPWrapper,
    remoteHome: string,
    options?: RemoteManagedHookInstallOptions
  ) => Promise<AgentHookInstallStatus>
]

const REMOTE_MANAGED_HOOK_INSTALLERS: readonly RemoteManagedHookInstaller[] = []

export const REMOTE_MANAGED_HOOK_INSTALLER_AGENTS: readonly AgentHookInstallStatus['agent'][] =
  REMOTE_MANAGED_HOOK_INSTALLERS.map(([agent]) => agent)

export async function installRemoteManagedAgentHooks(
  _sftp: SFTPWrapper,
  _remoteHome: string,
  _options?: RemoteManagedHookInstallOptions
): Promise<AgentHookInstallStatus[]> {
  return []
}
