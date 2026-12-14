import { describe, expect, it } from 'vitest'
import { buildAgentDraftLaunchPlan, buildAgentStartupPlan } from './tui-agent-startup'
import { tokenizeStartupCommand } from './tui-agent-startup-shell'
import {
  buildStartupCommandSubmission,
  hasControlByte
} from '../../shell/launch/startup-command-submission'
import type { TuiAgent } from '../catalog/tui-agent'
import { TUI_AGENT_CONFIG } from '../catalog/tui-agent-config'

describe('PowerShell typographic single quotes (#57253)', () => {
  it('reads a doubled typographic quote inside a single-quoted literal as one', () => {
    const parsed = tokenizeStartupCommand(
      "'Bob\u2019\u2019s \u2018\u2018x\u201A\u201A\u201B\u201B'",
      'powershell'
    )
    expect(parsed.ok && parsed.tokens).toEqual(['Bob\u2019s \u2018x\u201A\u201B'])
  })
})

describe('Windows PTY startup-command control-byte handling', () => {
  const allAgents = Object.keys(TUI_AGENT_CONFIG).filter((key): key is TuiAgent =>
    Object.hasOwn(TUI_AGENT_CONFIG, key)
  )

  it.each([
    'first line\nsecond line',
    'first line\r\nsecond line',
    'first line\rsecond line',
    'fix bug\x03continue',
    'fix bug\x1b[201~continue',
    'fix bug\x15continue',
    'fix bug\x08\x7fcontinue'
  ])('keeps raw C0/DEL bytes out of cmd and PowerShell launchCommand: %j', (prompt) => {
    for (const shell of ['cmd', 'powershell'] as const) {
      for (const agent of allAgents) {
        const plan = buildAgentStartupPlan({
          agent,
          prompt,
          cmdOverrides: {},
          platform: 'win32',
          shell
        })
        expect(plan, `expected startup plan for ${agent} (${shell})`).not.toBeNull()
        expect(
          hasControlByte(plan!.launchCommand),
          `${agent} (${shell}) launchCommand must not contain raw C0/DEL bytes`
        ).toBe(false)

        const draftPlan = buildAgentDraftLaunchPlan({
          agent,
          draft: prompt,
          cmdOverrides: {},
          platform: 'win32',
          shell
        })
        if (draftPlan) {
          expect(
            hasControlByte(draftPlan.launchCommand),
            `${agent} (${shell}) draft launchCommand must not contain raw C0/DEL bytes`
          ).toBe(false)
        }
      }
    }
  })

  it('keeps PowerShell TAB and multiline prompts inline via backtick escapes and round-trips cleanly', () => {
    const prompt = 'func main() {\n\tfmt.Println("$HOME")\n}'
    const plan = buildAgentStartupPlan({
      agent: 'pi',
      prompt,
      cmdOverrides: {},
      platform: 'win32',
      shell: 'powershell'
    })
    expect(plan?.launchCommand).toBe('pi "func main() {`n`tfmt.Println(`"`$HOME`")`n}"')
    expect(plan?.followupPrompt).toBeNull()
    expect(hasControlByte(plan!.launchCommand)).toBe(false)
    const parsed = tokenizeStartupCommand(plan!.launchCommand, 'powershell')
    expect(parsed.ok && parsed.tokens).toEqual(['pi', prompt])
    expect(parsed.ok && parsed.spans.every((span) => !span.divergesFromShell)).toBe(true)
  })

  it('strips embedded bracketed-paste end markers inside bracketed paste submissions', () => {
    const submitted = buildStartupCommandSubmission("pi 'a\x1b[201~\nb'", {
      bracketedPasteSafe: true
    })
    expect(submitted.startsWith('\x1b[200~')).toBe(true)
    expect(submitted.endsWith('\x1b[201~\r')).toBe(true)
    const inner = submitted.slice('\x1b[200~'.length, -'\x1b[201~\r'.length)
    expect(inner).not.toContain('\x1b[201~')
  })
})
