import {
  getCommitMessageAgentSpec,
  type CommitMessageAgentSpec
} from '../../../source-control/ai/generation/commit-message-agent-spec'
import type { TuiAgent } from '../../../agent-launch/catalog/tui-agent'

export type AgentModelProbeSpec = Omit<
  CommitMessageAgentSpec,
  'promptDelivery' | 'buildArgs' | 'modelFlag' | 'effortFlag'
>

const MODEL_DISCOVERY_ONLY_SPECS: Partial<Record<TuiAgent, AgentModelProbeSpec>> = {}

export function getAgentModelProbeSpec(agentId: TuiAgent): AgentModelProbeSpec | undefined {
  return getCommitMessageAgentSpec(agentId) ?? MODEL_DISCOVERY_ONLY_SPECS[agentId]
}
