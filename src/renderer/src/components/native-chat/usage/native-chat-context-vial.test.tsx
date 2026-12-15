// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { summarizeContextUsage } from '../../../../../shared/native-chat/native-chat-context-usage-summary'
import {
  contextVialReadout,
  contextVialWavePath,
  createContextVialWaveField
} from './native-chat-context-vial-model'
import { NativeChatContextUsageRing } from './NativeChatContextUsageRing'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const usageAt = (percentage: number, usedTokens: number | null = 61_000) =>
  summarizeContextUsage({
    usedTokens,
    windowTokens: usedTokens === null ? null : 100_000,
    percentage,
    estimated: false,
    categories: []
  })

it('maps Pi context percentage to a clamped vial fill, critical state and token readout', () => {
  expect(contextVialReadout(usageAt(61))).toEqual({
    filledPercent: 61,
    fraction: 0.61,
    critical: false,
    tokens: { used: '61k', window: '100k' }
  })
  expect(contextVialReadout(usageAt(91))).toMatchObject({ fraction: 0.91, critical: true })
  expect(contextVialReadout(usageAt(140))).toMatchObject({ filledPercent: 100, fraction: 1 })
  expect(contextVialReadout(usageAt(-12))).toMatchObject({ filledPercent: 0, fraction: 0 })
  // Percent-only providers keep the fraction and drop the fake token counts.
  expect(contextVialReadout(usageAt(37, null))).toEqual({
    filledPercent: 37,
    fraction: 0.37,
    critical: false,
    tokens: null
  })
})

it('approaches the target fill and settles its 24-node wave without overshooting the glass', () => {
  const field = createContextVialWaveField(0.2)
  expect(field.heights).toHaveLength(24)
  field.setTargetFill(0.8)
  field.injectSlosh(1)
  for (let step = 0; step < 600; step += 1) {
    field.step(1 / 60)
  }
  expect(field.fill).toBeCloseTo(0.8, 3)
  expect(field.settled()).toBe(true)
  field.setTargetFill(3)
  expect(field.targetFill).toBe(1)
  field.setTargetFill(-1)
  expect(field.targetFill).toBe(0)
  const path = contextVialWavePath(field.heights, 16, 10)
  expect(path.startsWith('M0.00 10.00')).toBe(true)
  expect(path).toContain('L16.00 10.00')
})

it('exposes an aria progress readout and uses the ring fallback under reduced transparency', () => {
  const matchMedia = vi.fn((query: string) => ({
    matches: query.includes('prefers-reduced-transparency'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false
  }))
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: matchMedia })
  const { container } = render(<NativeChatContextUsageRing usage={usageAt(61)} />)
  const progress = screen.getByRole('progressbar')
  expect(progress.getAttribute('aria-valuenow')).toBe('61')
  expect(progress.getAttribute('aria-valuemin')).toBe('0')
  expect(progress.getAttribute('aria-valuemax')).toBe('100')
  expect(container.querySelector('[data-context-vial-render="ring"]')).toBeTruthy()
  expect(container.querySelector('[data-context-vial-render="vial"]')).toBeNull()

  matchMedia.mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false
  }))
  cleanup()
  const vial = render(<NativeChatContextUsageRing usage={usageAt(61)} />)
  expect(vial.container.querySelector('[data-context-vial-render="vial"]')).toBeTruthy()
  expect(vial.container.querySelector('[data-context-vial-fill="0.610"]')).toBeTruthy()
})
