import { agentArgTerminatorIndex } from '../../agent-session/options/launch/agent-session-option-agent-args'
import { TUI_AGENT_CONFIG } from '../catalog/tui-agent-config'
import type { TuiAgent } from '../catalog/tui-agent'
import {
  quoteStartupArg,
  tokenizeStartupCommand,
  type AgentStartupShell
} from './tui-agent-startup-shell'

function agentOptionTokens(
  agentArgs: string | null | undefined,
  shell: AgentStartupShell
): readonly string[] | null {
  const parsed = tokenizeStartupCommand(agentArgs?.trim() ?? '', shell)
  return parsed.ok ? parsed.tokens : []
}

export function argvPromptSeparator(
  agent: TuiAgent,
  _launchCommand: string,
  agentArgs: string | null | undefined,
  shell: AgentStartupShell
): string {
  const separator = TUI_AGENT_CONFIG[agent].argvPromptSeparator
  if (!separator) {
    return ''
  }
  const tokens = agentOptionTokens(agentArgs, shell)
  if (!tokens || agentArgTerminatorIndex(agent, tokens) < tokens.length) {
    return ''
  }
  return ` ${quoteStartupArg(separator, shell)}`
}
