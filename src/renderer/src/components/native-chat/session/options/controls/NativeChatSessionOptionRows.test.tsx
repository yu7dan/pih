// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { SessionOptionDescriptor } from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import { NativeChatSessionOptionRows } from './NativeChatSessionOptionRows'

afterEach(cleanup)

const base = { transport: 'agent-session', settable: true, valueSource: 'applied' } as const
const effort = (choices: string[]): SessionOptionDescriptor => ({
  ...base,
  id: 'effort',
  label: 'Thinking',
  category: 'thought_level',
  kind: {
    type: 'select',
    currentValue: choices[0],
    choices: choices.map((value) => ({ value, label: value }))
  }
})

it('renders Pi thinking off→max on one row with a cycle control and no legacy placeholders', () => {
  render(
    <NativeChatSessionOptionRows
      options={[effort(['max', 'off', 'minimal', 'low', 'medium', 'high', 'xhigh'])]}
      shownReason={null}
      pendingIds={new Set()}
      divided={false}
      layout="menu"
      onSet={() => {}}
      onAction={() => {}}
    />
  )
  const slider = screen.getByRole('slider', { name: 'Thinking' })
  expect(slider.querySelectorAll('[data-effort-stop]')).toHaveLength(7)
  expect(screen.getByRole('button', { name: 'Cycle thinking level' })).toBeTruthy()
  expect(screen.queryByText('Ultracode')).toBeNull()
  expect(screen.queryByText('Fast')).toBeNull()
  const label = slider.previousElementSibling!
  expect(
    [...label.querySelectorAll(':scope > .invisible')].map((node) => node.textContent)
  ).toEqual(['Default', 'Off', 'Min', 'Low', 'Med', 'High', 'XHigh', 'Max', '—'])
})

it('shows the agent default for an unreported live thinking level', () => {
  const descriptor: SessionOptionDescriptor = {
    ...effort(['off', 'low', 'high']),
    valueSource: 'unknown',
    kind: {
      type: 'select',
      currentValue: undefined,
      choices: ['off', 'low', 'high'].map((value) => ({ value, label: value }))
    }
  }
  render(
    <NativeChatSessionOptionRows
      options={[descriptor]}
      shownReason={null}
      pendingIds={new Set()}
      divided={false}
      layout="inline"
      onSet={() => {}}
      onAction={() => {}}
    />
  )
  expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('Default')
})
