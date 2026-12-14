import { describe, expect, it } from 'vitest'
import { StructuredAgentSessionExtensionUi } from './structured-agent-session-extension-ui'

describe('StructuredAgentSessionExtensionUi', () => {
  it('keeps sessions isolated, publishes bounded state, and notifies changes', () => {
    const changes: string[] = []
    const ui = new StructuredAgentSessionExtensionUi({
      onChange: (sessionId) => changes.push(sessionId),
      now: () => 1_000
    })
    ui.publish('a', { method: 'setStatus', statusKey: 'build', statusText: 'running' })
    ui.publish('b', { method: 'setTitle', title: 'Other' })
    ui.publish('a', { type: 'notify', message: 'done', notifyType: 'warning' })
    ui.publish('a', { type: 'prefill', text: 'draft' })
    ui.publish('a', { method: 'set_editor_text', text: 'draft 2' })

    expect(ui.read('a')).toMatchObject({
      state: {
        statusSlots: [{ key: 'build', text: 'running', severity: 'info' }],
        tabTitle: null
      },
      prefill: { text: 'draft 2' }
    })
    expect(ui.read('b')).toMatchObject({ state: { tabTitle: 'Other', statusSlots: [] } })
    expect(ui.read('a')?.notifications).toHaveLength(1)
    expect(changes).toEqual(['a', 'b', 'a', 'a', 'a'])
  })

  it('ignores duplicates and malformed frames, and clears on close', () => {
    const changes: string[] = []
    const ui = new StructuredAgentSessionExtensionUi({
      onChange: (sessionId) => changes.push(sessionId),
      now: () => 1_000
    })
    ui.publish('a', { type: 'notify', message: 'same' })
    ui.publish('a', { type: 'notify', message: 'same' })
    ui.publish('a', { type: 'bogus' })
    expect(ui.read('a')?.notifications).toHaveLength(1)
    expect(changes).toEqual(['a'])

    ui.publish('a', { method: 'setWidget', widgetKey: 'w', widgetLines: ['one', 'two'] })
    expect(ui.read('a')?.state.widgets).toHaveLength(1)
    ui.publish('a', { method: 'setWidget', widgetKey: 'w', widgetLines: null })
    expect(ui.read('a')?.state.widgets).toEqual([])

    ui.clear('a')
    expect(ui.read('a')).toBeNull()
    expect(ui.read('missing')).toBeNull()
    ui.clear('missing')
    expect(changes.at(-1)).toBe('a')
  })
})
