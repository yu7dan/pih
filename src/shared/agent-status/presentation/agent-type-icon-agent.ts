import type { AgentType } from '../contracts/agent-status-types'
import type { TerminalAgent } from '../identity/terminal-agent'
import { isTuiAgent } from '../../agent-launch/catalog/tui-agent-config'

const ICONABLE_AGENT_TYPES: Record<TerminalAgent, true> = {
  pi: true
}

export function agentTypeToIconAgent(
  agentType: AgentType | null | undefined
): TerminalAgent | null {
  if (!agentType || agentType === 'unknown') {
    return null
  }
  return isTuiAgent(agentType) && Object.hasOwn(ICONABLE_AGENT_TYPES, agentType) ? agentType : null
}
