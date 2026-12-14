import type { HostAccountLaunchEnv } from '../../../shared/agent-launch/startup/host-account-launch-env'

export function createWslHostClaudeProfileRefresh(): (
  launchEnv: HostAccountLaunchEnv
) => Promise<void> {
  return async () => {}
}
