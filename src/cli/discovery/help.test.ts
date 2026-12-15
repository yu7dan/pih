import { describe, expect, it, vi } from 'vitest'

import { findCommandSpec, isCommandGroup } from '../arguments/args'
import { COMMAND_SPECS } from '../specs'
import { formatCommandHelp, formatGroupHelp } from './help'
import { buildAgentContext } from './agent-context'
import { ROOT_HELP_TEXT_PRIMARY } from './root-help-text-primary'

describe('formatGroupHelp', () => {
  it('reaches every command, hidden ones included, from its group typed by name', () => {
    for (const spec of COMMAND_SPECS) {
      for (let depth = 1; depth < spec.path.length; depth++) {
        const group = spec.path.slice(0, depth)
        if (findCommandSpec(COMMAND_SPECS, group)) {
          continue
        }
        expect(isCommandGroup(COMMAND_SPECS, group), group.join(' ')).toBe(true)
      }
    }
    expect(formatGroupHelp(COMMAND_SPECS, ['bot', 'look-around'])).toContain('  set ')
    expect(formatGroupHelp(COMMAND_SPECS, ['bot'])).not.toContain('  look-around set ')
  })
})

describe('Pi-first CLI discovery copy', () => {
  it('uses Pi-first headings and pih commands in root help', () => {
    expect(ROOT_HELP_TEXT_PRIMARY).toContain('Multi-task collaboration:')
    expect(ROOT_HELP_TEXT_PRIMARY).toContain('Assistants:')
    expect(ROOT_HELP_TEXT_PRIMARY).toContain('Pi:')
    expect(ROOT_HELP_TEXT_PRIMARY).not.toContain('Bots:')
    expect(ROOT_HELP_TEXT_PRIMARY).not.toMatch(
      /\borca (?:open|serve|status|agent|worktree|terminal|orchestration)\b/i
    )
  })

  it('emits Pi-first agent-context without removed agents or legacy command examples', () => {
    vi.stubEnv('PIH_CLI_COMMAND', 'pih')
    const schema = buildAgentContext(COMMAND_SPECS)
    const summary = (command: string): string =>
      schema.commands.find((entry) => entry.command === command)?.summary ?? ''
    expect(summary('agent launch')).toContain('Start Pi')
    expect(summary('agent installed')).toContain('Pi CLI')
    expect(summary('orchestration worker-start')).toContain('Pi subtask')
    const serialized = JSON.stringify(schema)
    expect(serialized).not.toMatch(/\b(?:claude|codex|gemini|opencode|antigravity)\b/i)
    expect(serialized).not.toMatch(
      /(?:^|[\s`])orca (?:open|agent|worktree|terminal|orchestration)\b/
    )
  })
})

describe('formatCommandHelp', () => {
  it('documents every orchestration send option', () => {
    const sendSpec = findCommandSpec(COMMAND_SPECS, ['orchestration', 'send'])
    expect(sendSpec).toBeDefined()

    const sendHelp = formatCommandHelp(sendSpec!)
    const optionsBlock = sendHelp.split('\n\nNotes:')[0]?.split('\nOptions:\n')[1] ?? ''
    const bareFlags = optionsBlock
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => /^--[a-z0-9-]+$/.test(line))
    expect(bareFlags).toEqual([])
  })

  it("shows terminal wait's --for conditions on terminal wait only", () => {
    const withConditions = COMMAND_SPECS.filter((spec) =>
      formatCommandHelp(spec).includes('exit|tui-idle')
    ).map((spec) => spec.path.join(' '))
    expect(withConditions).toEqual(['terminal wait'])
  })
})
