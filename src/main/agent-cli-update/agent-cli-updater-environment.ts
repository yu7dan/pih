import type { AgentCliUpdateAgent } from '../../shared/agent-launch/installation/agent-cli-update'

export function agentCliUpdaterEnvironment(
  _agent: AgentCliUpdateAgent,
  env: Record<string, string>,
  _platform: NodeJS.Platform = process.platform
): Record<string, string> {
  return env
}
