// How each terminal agent's CLI takes servers for one run without Orca editing its own config.
import type { TuiAgent } from '../../../shared/agent-launch/catalog/tui-agent'
import {
  findAgentExecutableIndex,
  isAgentExecutableToken,
  unwrapAgentCommandSlice
} from '../../../shared/agent-launch/startup/agent-executable-args'
import { tokenizeStartupCommand } from '../../../shared/agent-launch/startup/tui-agent-startup-shell'
import type { TerminalMcpAdapter, TerminalMcpLaunch } from './terminal-mcp-delivery'
import { pi } from './terminal-mcp-pi-adapter'

export type {
  TerminalMcpAdapter,
  TerminalMcpDelivery,
  TerminalMcpLaunch
} from './terminal-mcp-delivery'

const ADAPTERS: Partial<Record<TuiAgent, TerminalMcpAdapter>> = {
  pi
}

export function terminalMcpAdapterFor(agent: TuiAgent): TerminalMcpAdapter | null {
  return ADAPTERS[agent] ?? null
}

export function terminalMcpExecutable(
  adapter: TerminalMcpAdapter,
  launch: TerminalMcpLaunch
): string | null {
  const slice = unwrapAgentCommandSlice(launch.command, launch.shell)
  const parsed = tokenizeStartupCommand(
    launch.command.slice(slice.start, slice.end),
    launch.shell
  )
  if (!parsed.ok) {
    return null
  }
  const index = findAgentExecutableIndex(parsed.tokens, launch.shell, (token) =>
    adapter.executables.some((name) => isAgentExecutableToken(token, [name]))
  )
  if (index === -1) {
    return null
  }
  if (!adapter.launcher) {
    return parsed.tokens[index] ?? null
  }
  const subcommand = parsed.tokens[index + 1]
  return subcommand === adapter.launcher.subcommand ? adapter.launcher.runs : null
}
