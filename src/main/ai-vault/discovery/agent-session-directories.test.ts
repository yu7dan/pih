import { homedir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { normalizeAgentSessionsDir, piSessionsDir } from './agent-session-directories'
import { piSessionHistorySessionsDir } from './session-scanner-agent-sources'

const KEYS = ['PI_CODING_AGENT_DIR', 'PI_CODING_AGENT_SESSION_DIR'] as const
const saved: Partial<Record<(typeof KEYS)[number], string>> = {}

afterEach(() => {
  for (const key of KEYS) {
    const value = saved[key]
    delete saved[key]
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
})

function setEnv(key: (typeof KEYS)[number], value: string): void {
  if (!(key in saved)) {
    saved[key] = process.env[key]
  }
  process.env[key] = value
}

describe('Pi session root resolution', () => {
  it('prefers PI_CODING_AGENT_SESSION_DIR verbatim over the agent dir', () => {
    setEnv('PI_CODING_AGENT_DIR', '/tmp/custom-home')
    setEnv('PI_CODING_AGENT_SESSION_DIR', '/tmp/explicit-sessions/')
    expect(piSessionHistorySessionsDir()).toBe('/tmp/explicit-sessions')
    expect(
      piSessionsDir({
        env: { PI_CODING_AGENT_DIR: '/tmp/custom-home' },
        accountHomePath: '/tmp/other'
      })
    ).toBe('/tmp/other/sessions')
  })

  it('nests sessions under PI_CODING_AGENT_DIR instead of returning the agent dir verbatim', () => {
    setEnv('PI_CODING_AGENT_DIR', '/tmp/custom-home/')
    delete process.env.PI_CODING_AGENT_SESSION_DIR
    expect(piSessionHistorySessionsDir()).toBe('/tmp/custom-home/sessions')
    expect(normalizeAgentSessionsDir('/tmp/custom-home', '.pi')).toBe('/tmp/custom-home/sessions')
  })

  it('uses the account home provided by the importer, not process env globals', () => {
    setEnv('PI_CODING_AGENT_DIR', '/tmp/process-home')
    expect(piSessionsDir({ env: {}, accountHomePath: '/tmp/selected-home/' })).toBe(
      '/tmp/selected-home/sessions'
    )
    expect(
      piSessionsDir({
        env: { PI_CODING_AGENT_SESSION_DIR: '/tmp/env-sessions' },
        accountHomePath: '/tmp/selected-home'
      })
    ).toBe('/tmp/env-sessions')
  })

  it('falls back to ~/.pi/agent/sessions when no override is set', () => {
    expect(piSessionsDir({ env: {} })).toBe(join(homedir(), '.pi', 'agent', 'sessions'))
  })
})
