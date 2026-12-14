import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { requireLegacyAgentSessionAccountHome } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import type { resolveTuiAgentLaunchEnv } from '../../../../shared/agent-launch/choices/tui-agent-launch-defaults'
import type { CommitMessageGenerationTarget } from '../../../text-generation/source-control-text-generation-types'

/** Default naming follows the native account binding. */
export async function chatNamingAgentTarget(
  record: AgentSessionRecord,
  cwd: string,
  resolveEnvironment: (agent: string) => Promise<Record<string, string>>,
  _settings?: Parameters<typeof resolveTuiAgentLaunchEnv>[1]
): Promise<CommitMessageGenerationTarget> {
  const env = await resolveEnvironment(record.provider)
  const home = requireLegacyAgentSessionAccountHome(record.accountHome)
  return { kind: 'local', cwd, env: { ...env, [home.variable]: home.path } }
}
