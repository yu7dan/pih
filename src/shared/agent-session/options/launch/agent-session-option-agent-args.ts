import { findOptionOccurrence } from '../../../cli/command-option-occurrence'
import type { AgentType } from '../../../agent-status/contracts/agent-status-types'

// Required values consume dash-leading text; boolean and optional-valued options are excluded.
const AGENT_REQUIRED_VALUE_OPTIONS: Partial<Record<AgentType, readonly string[]>> = {
  // Pi 1.5.0 parseArgs (dist/cli/args.js); --mode, --use-theme, --tui-mode refuse dash-leading values.
  pi: [
    '--provider',
    '--model',
    '--api-key',
    '--system-prompt',
    '--append-system-prompt',
    '--name',
    '-n',
    '--session',
    '--session-id',
    '--fork',
    '--session-dir',
    '--models',
    '--tools',
    '-t',
    '--exclude-tools',
    '-xt',
    '--thinking',
    '--export',
    '--extension',
    '-e',
    '--skill',
    '--prompt-template',
    '--theme'
  ]
}

export function agentArgTerminatorIndex(agent: AgentType, tokens: readonly string[]): number {
  return (
    findOptionOccurrence(tokens, ['--'], false, agentRequiredValueOptions(agent))?.index ??
    tokens.length
  )
}

export function agentArgOptionTokens(tokens: readonly string[]): readonly string[] {
  const terminator = tokens.indexOf('--')
  return terminator === -1 ? tokens : tokens.slice(0, terminator)
}

/** Removes each occurrence before `--`, or only those whose value `matchesValue` accepts. */
export function removeAgentArgOption(
  agent: AgentType,
  tokens: readonly string[],
  aliases: readonly string[],
  matchesValue: (value: string | undefined) => boolean = () => true,
  takesValue: boolean | 'required' = true
): string[] {
  const kept: string[] = []
  const required = agentRequiredValueOptions(agent)
  let cursor = 0
  let found = findOptionOccurrence(tokens, aliases, true, required, cursor, takesValue)
  while (found) {
    const end = found.index + found.consumed
    const keptEnd = matchesValue(found.value) ? found.index : end
    for (let index = cursor; index < keptEnd; index += 1) {
      kept.push(tokens[index])
    }
    cursor = end
    found = findOptionOccurrence(tokens, aliases, true, required, cursor, takesValue)
  }
  for (let index = cursor; index < tokens.length; index += 1) {
    kept.push(tokens[index])
  }
  return kept
}

/** Shared required-operand facts for terminal parsing. */
export function agentRequiredValueOptions(agent: string): readonly string[] {
  const value: unknown = Object.getOwnPropertyDescriptor(AGENT_REQUIRED_VALUE_OPTIONS, agent)?.value
  return Array.isArray(value) && value.every((item): item is string => typeof item === 'string')
    ? value
    : []
}
