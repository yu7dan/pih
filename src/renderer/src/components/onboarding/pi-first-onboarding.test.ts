// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { STEPS, stepIndexAfterCompletedStep } from './use-onboarding-flow-types'
import { PI_ONBOARDING_DEFAULTS } from './use-onboarding-flow-persistence'

describe('Pi-first onboarding steps', () => {
  it('runs welcome → theme → notifications with no agent picker or terminal fork', () => {
    expect(STEPS.map((step) => step.id)).toEqual(['welcome', 'theme', 'notifications'])
    expect(STEPS.some((step) => step.id === 'agent_surface' || step.id === 'agent')).toBe(false)
    expect(STEPS.some((step) => step.id === 'windows_terminal' || step.id === 'integrations')).toBe(
      false
    )
    expect(stepIndexAfterCompletedStep(-1)).toBe(0)
    expect(stepIndexAfterCompletedStep(1)).toBe(1)
    expect(stepIndexAfterCompletedStep(2)).toBe(2)
    expect(PI_ONBOARDING_DEFAULTS).toEqual({ defaultTuiAgent: 'pi', agentDefaultSurface: 'chat' })
  })
})
