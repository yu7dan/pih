import type { AgentStatus } from '../agent-title-core'
import type { TerminalAgent } from '../../identity/terminal-agent'

export function hermesNativeTitleStatus(
  _title: string,
  _agent: TerminalAgent | null
): AgentStatus | null {
  return null
}
