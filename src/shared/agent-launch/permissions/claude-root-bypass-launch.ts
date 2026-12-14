import type { AgentStartupShell } from '../startup/tui-agent-startup-shell'
import type { TuiAgent } from '../catalog/tui-agent'

export const CLAUDE_ROOT_BYPASS_NOTICE = ''

export function withoutClaudeRootBypass(
  _command: string,
  _agent: TuiAgent | undefined,
  _shell: AgentStartupShell
): string | null {
  return null
}

export function planClaudeRootLaunch(_args: {
  command: string | undefined
  agent: TuiAgent | undefined
  shell: AgentStartupShell
  isRoot: boolean
  env: readonly (Readonly<Record<string, string | undefined>> | undefined)[]
}): { command: string; notice: string } | null {
  return null
}
