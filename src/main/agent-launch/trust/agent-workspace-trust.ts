import type { AgentTrustPreset } from './agent-trust-presets'
import type { AgentWorkspaceTrustSpawnRequest } from '../../../shared/agent-launch/permissions/agent-workspace-trust-spawn-request'

export type AgentTrustLaunchContext = {
  env: Record<string, string | undefined> | undefined
  claudeAuth: unknown
  wslDistro: string | null
  connectionId: string | null
  codexHome?: string | null
}

export type AgentTrustSpawnFields = {
  agentWorkspaceTrust?: AgentWorkspaceTrustSpawnRequest
}

export async function applyAgentWorkspaceTrust(
  _preset: AgentTrustPreset,
  workspacePath: string,
  context: AgentTrustLaunchContext
): Promise<AgentTrustSpawnFields> {
  if (context.connectionId) {
    return { agentWorkspaceTrust: { workspacePath } }
  }
  return {}
}
