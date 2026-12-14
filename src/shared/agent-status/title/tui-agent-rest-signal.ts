import { detectAgentStatusFromTitle } from './agent-title-status'
import { getSyntheticAgentTerminalTitle } from './synthetic-agent-title'
import type { TuiAgent } from '../../agent-launch/catalog/tui-agent'
import { TUI_AGENT_CONFIG } from '../../agent-launch/catalog/tui-agent-config'

export type TuiAgentRestSignal = 'hook-done' | 'synthetic-title' | 'title' | 'ready-body' | 'none'

const IDENTITY_REST_SIGNALS: Partial<Record<TuiAgent, TuiAgentRestSignal>> = {}

export function getTuiAgentRestSignal(agent: TuiAgent): TuiAgentRestSignal {
  const identitySignal = IDENTITY_REST_SIGNALS[agent]
  if (identitySignal) {
    return identitySignal
  }
  if (getSyntheticAgentTerminalTitle(agent, 'done') !== null) {
    return 'synthetic-title'
  }
  if (detectAgentStatusFromTitle(TUI_AGENT_CONFIG[agent].expectedProcess) !== null) {
    return 'title'
  }
  return 'none'
}
