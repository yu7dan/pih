// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'

import { animateSpring, commitFinalSpringStyles, staggerSpring } from './animate'
import { glideIndicator } from './glide'

type AnimateCall = { keyframes: Keyframe[]; options: KeyframeAnimationOptions }

function installAnimateSpy(element: HTMLElement): AnimateCall[] {
  const calls: AnimateCall[] = []
  Object.defineProperty(element, 'animate', {
    configurable: true,
    value: (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      calls.push({ keyframes, options })
      return {
        finished: Promise.resolve(),
        cancel() {},
        commitStyles() {}
      } as unknown as Animation
    }
  })
  return calls
}

describe('animateSpring', () => {
  it('commits the final keyframe and never animates under reduced motion or tier off', () => {
    const element = document.createElement('div')
    const calls = installAnimateSpy(element)
    const handle = animateSpring(
      element,
      [{ transform: 'translate3d(10px, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }],
      { fill: 'forwards', reducedMotion: true, tier: 'ultra' }
    )
    expect(calls).toHaveLength(0)
    expect(handle.durationMs).toBe(0)
    expect(handle.easing).toBe('step-end')
    expect(element.style.transform).toBe('translate3d(0, 0, 0)')

    const offHandle = animateSpring(element, [{ opacity: 0 }, { opacity: 1 }], {
      fill: 'forwards',
      tier: 'off'
    })
    expect(calls).toHaveLength(0)
    expect(offHandle.durationMs).toBe(0)
    expect(element.style.opacity).toBe('1')
  })

  it('uses a 120ms ease-out tween for subtle and sampled spring easing for standard', () => {
    const subtleEl = document.createElement('div')
    const subtleCalls = installAnimateSpy(subtleEl)
    const subtle = animateSpring(subtleEl, [{ opacity: 0 }, { opacity: 0.5 }, { opacity: 1 }], {
      tier: 'subtle'
    })
    expect(subtle.durationMs).toBe(120)
    expect(subtle.easing).toBe('ease-out')
    expect(subtleCalls[0].keyframes).toHaveLength(2)
    expect((subtleCalls[0].options as { duration: number }).duration).toBe(120)

    const standardEl = document.createElement('div')
    const standardCalls = installAnimateSpy(standardEl)
    const standard = animateSpring(standardEl, [{ opacity: 0 }, { opacity: 1 }], {
      tier: 'standard',
      preset: 'snappy'
    })
    expect(standard.durationMs).toBeGreaterThan(80)
    expect(standard.easing.startsWith('linear(')).toBe(true)
    expect((standardCalls[0].options as { easing: string }).easing).toBe(standard.easing)
  })

  it('commits final styles for forwards fills when WAAPI is unavailable', () => {
    const element = document.createElement('div')
    Object.defineProperty(element, 'animate', { configurable: true, value: undefined })
    const handle = animateSpring(element, [{ opacity: 0 }, { transform: 'scale(1.05)' }], {
      tier: 'standard',
      fill: 'forwards'
    })
    expect(handle.animation).toBeNull()
    expect(element.style.transform).toBe('scale(1.05)')
    commitFinalSpringStyles(element, [{ transform: 'scale(0.9)' }, { transform: 'scale(1)' }])
    expect(element.style.transform).toBe('scale(1)')
  })
})

describe('staggerSpring and glideIndicator', () => {
  it('caps stagger delays under subtle and skips motion under off', () => {
    const elements = [document.createElement('div'), document.createElement('div')]
    const calls = elements.map(installAnimateSpy)
    staggerSpring(elements, [{ opacity: 0 }, { opacity: 1 }], {
      tier: 'subtle',
      delayStep: 80,
      maxDelay: 400
    })
    expect((calls[0][0].options as { delay: number }).delay).toBe(0)
    expect((calls[1][0].options as { delay: number }).delay).toBeLessThanOrEqual(96)

    const skipped = staggerSpring(
      [document.createElement('div')],
      [{ opacity: 0 }, { opacity: 1 }],
      {
        tier: 'off'
      }
    )
    expect(skipped.handles[0].durationMs).toBe(0)
  })

  it('returns a noop glide under reduced motion and animates transform from the previous rect', () => {
    const element = document.createElement('div')
    const calls = installAnimateSpy(element)
    const skipped = glideIndicator(
      element,
      { left: 0, top: 0, width: 40, height: 20 },
      { left: 60, top: 10, width: 60, height: 20 },
      { reducedMotion: true }
    )
    expect(skipped.animation).toBeNull()
    expect(calls).toHaveLength(0)

    glideIndicator(
      element,
      { left: 0, top: 0, width: 40, height: 20 },
      { left: 60, top: 10, width: 60, height: 20 },
      { tier: 'standard' }
    )
    expect(calls).toHaveLength(1)
    const firstFrame = calls[0].keyframes[0] as { transform: string }
    expect(firstFrame.transform).toContain('translate3d(-60.00px, -10.00px, 0)')
    expect(firstFrame.transform).toContain('scale(0.6667, 1.0000)')
  })
})
