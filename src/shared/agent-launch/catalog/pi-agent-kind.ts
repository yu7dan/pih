import { TUI_AGENT_CONFIG } from './tui-agent-config'
import {
  getCommandTokenPathBasename,
  getFirstCommandToken
} from '../../shell/command-resolution/command-token-scanner'
import { extractAgentLaunchCommand } from '../startup/agent-command-line-intent'

export type PiAgentKind = 'pi'

export const PRIMARY_AGENT_DIR_ENV_BY_KIND: Readonly<Record<PiAgentKind, string>> = {
  pi: 'PI_CODING_AGENT_DIR'
}

export const SOURCE_AGENT_DIR_ENV_BY_KIND: Readonly<Record<PiAgentKind, string>> = {
  pi: 'ORCA_PI_SOURCE_AGENT_DIR'
}

/** Pi emits agent_end milestones while still working; do not treat every event as turn completion. */
export function isPiCompatibleAgentType(
  agentType: string | null | undefined
): agentType is PiAgentKind {
  return agentType === 'pi'
}

function getLaunchBinary(command: string): string {
  return getCommandTokenPathBasename(getFirstCommandToken(command))
    .toLowerCase()
    .replace(/\.(?:cmd|exe|sh)$/, '')
}

const PI_LAUNCH_BINARY = getLaunchBinary(TUI_AGENT_CONFIG.pi.launchCmd)

export function detectExplicitPiAgentKindFromCommand(
  command: string | undefined
): PiAgentKind | null {
  const launchCommand = extractAgentLaunchCommand(command ?? '')
  const binary = getLaunchBinary(launchCommand)
  return binary === PI_LAUNCH_BINARY ? 'pi' : null
}

/** Detect the launched Pi kind; retain pi as the bare-shell integration default. */
export function detectPiAgentKindFromCommand(command: string | undefined): PiAgentKind {
  return detectExplicitPiAgentKindFromCommand(command) ?? 'pi'
}
