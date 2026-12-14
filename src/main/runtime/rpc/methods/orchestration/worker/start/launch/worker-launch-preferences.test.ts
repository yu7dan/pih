import { expect, it } from 'vitest'
import { resolveAgentLaunchCommand } from '../../../../../../../../shared/agent-launch/startup/tui-agent-launch-command'
import { tokenizeStartupCommand } from '../../../../../../../../shared/agent-launch/startup/tui-agent-startup-shell'
import { resolveWorkerLaunchPreferences } from './worker-launch-preferences'

it('threads Pi --model and --effort into the terminal launch argv', () => {
  const launch = resolveWorkerLaunchPreferences({
    agent: 'pi',
    model: 'anthropic/claude-sonnet-4-5',
    effort: 'low'
  })
  expect(launch.preferences).toEqual({
    model: 'anthropic/claude-sonnet-4-5',
    effort: 'low'
  })
  expect(launch.receipt).toEqual({
    requested: { agent: 'pi', model: 'anthropic/claude-sonnet-4-5', effort: 'low' },
    effective: { agent: 'pi', model: 'anthropic/claude-sonnet-4-5', effort: 'low' }
  })

  const resolved = resolveAgentLaunchCommand({
    agent: 'pi',
    cmdOverrides: {},
    platform: 'darwin',
    shell: 'posix',
    sessionOptions: launch.preferences
  })
  if (!resolved.ok) {
    throw new Error(resolved.error)
  }
  const tokens = tokenizeStartupCommand(resolved.command, 'posix')
  expect(tokens.ok && tokens.tokens).toEqual([
    'pi',
    '--model',
    'anthropic/claude-sonnet-4-5',
    '--thinking',
    'low'
  ])
  expect(resolved.appliedSessionOptions).toEqual({
    model: 'anthropic/claude-sonnet-4-5',
    effort: 'low'
  })
})

it('refuses a Pi model without a provider/id and an unknown thinking level', () => {
  expect(() => resolveWorkerLaunchPreferences({ agent: 'pi', model: 'gpt-5' })).toThrowError(
    /needs a provider\/id model/
  )
  expect(() =>
    resolveWorkerLaunchPreferences({
      agent: 'pi',
      model: 'anthropic/claude-sonnet-4-5',
      effort: 'extreme'
    })
  ).toThrowError(/does not support effort extreme/)
})
