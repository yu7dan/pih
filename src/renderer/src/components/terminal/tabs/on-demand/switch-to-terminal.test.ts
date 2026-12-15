// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { findSwitchTerminalTab, type SwitchTerminalTabCandidate } from './switch-to-terminal'

const tabs: SwitchTerminalTabCandidate[] = [
  { id: 'chat-1', entityId: 'session-1', contentType: 'agent-session', groupId: 'left' },
  { id: 'term-right', entityId: 'pty-right', contentType: 'terminal', groupId: 'right' },
  { id: 'term-left', entityId: 'pty-left', contentType: 'terminal', groupId: 'left' }
]

describe('terminal on demand switch', () => {
  it('restores/switches to an existing terminal tab in the same group instead of replacing it', () => {
    expect(findSwitchTerminalTab(tabs, 'left')?.id).toBe('term-left')
    expect(findSwitchTerminalTab(tabs, 'right')?.id).toBe('term-right')
  })

  it('falls back to the first restored terminal tab and never treats a Pi chat as terminal', () => {
    expect(findSwitchTerminalTab(tabs, 'missing-group')?.id).toBe('term-right')
    expect(findSwitchTerminalTab(tabs.slice(0, 1), 'left')).toBeNull()
  })
})
