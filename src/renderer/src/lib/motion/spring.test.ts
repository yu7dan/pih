// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'

import { SPRING_PRESETS, springDurationMs, springLinear } from './spring'
import {
  ambientProfile,
  DEFAULT_AMBIENT_TIER,
  DEFAULT_MOTION_TIER,
  normalizeAmbientIntensity,
  resolveAmbientTier,
  resolveMotionTier
} from './tiers'
import { readMotionTier, readPrefersReducedMotion } from './environment'

describe('springLinear', () => {
  it('is deterministic for identical options and returns frozen endpoint samples', () => {
    const first = springLinear({ preset: 'indicator' })
    const second = springLinear({ preset: 'indicator' })
    expect(second).toBe(first)
    expect(first.samples[0]).toBe(0)
    expect(first.samples.at(-1)).toBe(1)
    expect(first.solveAt(0)).toBe(0)
    expect(first.solveAt(10)).toBeCloseTo(1, 5)
    expect(first.easing.startsWith('linear(0,')).toBe(true)
    expect(first.easing.endsWith(', 1)')).toBe(true)
    expect(first.durationMs).toBeGreaterThanOrEqual(80)
    expect(first.durationMs).toBeLessThanOrEqual(3600)
    expect(Object.isFrozen(first.samples)).toBe(true)
    expect(springDurationMs('indicator')).toBe(first.durationMs)
  })

  it('uses the exact Prism presets', () => {
    expect(SPRING_PRESETS.snappy).toEqual({ stiffness: 420, damping: 30, mass: 0.9 })
    expect(SPRING_PRESETS.micro).toEqual({ stiffness: 440, damping: 24, mass: 0.85 })
    expect(SPRING_PRESETS.indicator).toEqual({ stiffness: 430, damping: 32, mass: 0.9 })
    expect(SPRING_PRESETS.default).toEqual({ stiffness: 380, damping: 26, mass: 1 })
    expect(SPRING_PRESETS.gentle).toEqual({ stiffness: 260, damping: 26, mass: 1.05 })
    expect(SPRING_PRESETS.bouncy).toEqual({ stiffness: 380, damping: 20, mass: 1 })
  })

  it('stays finite across underdamped, critical and overdamped regimes', () => {
    for (const opts of [
      { preset: 'bouncy' },
      { stiffness: 380, damping: 2 * Math.sqrt(380), mass: 1 },
      { stiffness: 380, damping: 80, mass: 1 }
    ] as const) {
      const result = springLinear({ ...opts, sampleCount: 24 })
      expect(result.samples).toHaveLength(24)
      expect(result.samples.every((sample) => Number.isFinite(sample))).toBe(true)
      expect(result.samples[0]).toBe(0)
      expect(result.samples[23]).toBe(1)
      expect(result.solveAt(0.5)).toBeGreaterThan(0)
    }
  })

  it('clamps invalid inputs instead of producing NaN curves', () => {
    const result = springLinear({ stiffness: -100, damping: 0, mass: 0, sampleCount: 1 })
    expect(result.samples.length).toBe(12)
    expect(result.easing).not.toContain('NaN')
    expect(result.durationMs).toBeGreaterThanOrEqual(80)
  })
})

describe('motion tiers', () => {
  it('defaults motion and ambient layers to the full Prism tier', () => {
    expect(DEFAULT_MOTION_TIER).toBe('ultra')
    expect(DEFAULT_AMBIENT_TIER).toBe('ultra')
    expect(resolveMotionTier(undefined, false)).toBe('ultra')
    expect(resolveAmbientTier(undefined, false)).toBe('ultra')
  })

  it('reduced motion always resolves to off', () => {
    expect(resolveMotionTier('ultra', true)).toBe('off')
    expect(resolveAmbientTier('ultra', true)).toBe('off')
    expect(ambientProfile('off').maxFps).toBe(0)
  })

  it('ambient profiles cap fps/cells by tier while the default ultra stays full', () => {
    const subtle = ambientProfile('subtle')
    const standard = ambientProfile('standard')
    const ultra = ambientProfile('ultra')
    expect(standard.intensity).toBeLessThan(ultra.intensity)
    expect(ambientProfile(DEFAULT_AMBIENT_TIER).maxFps).toBe(ultra.maxFps)
    expect(standard.maxFps).toBeLessThan(ultra.maxFps)
    expect(standard.maxCells).toBeLessThan(ultra.maxCells)
    expect(subtle.maxDpr).toBeLessThanOrEqual(standard.maxDpr)
    expect(ultra.maxDpr).toBe(2)
  })

  it('normalizes ambient intensity ratios and percentages', () => {
    expect(normalizeAmbientIntensity(null)).toBe(1)
    expect(normalizeAmbientIntensity(0)).toBe(0)
    expect(normalizeAmbientIntensity(0.45)).toBe(0.45)
    expect(normalizeAmbientIntensity(45)).toBe(0.45)
    expect(normalizeAmbientIntensity('nope')).toBe(1)
  })
})

describe('motion environment', () => {
  it('reads Pih attributes before OS preference and lets reduced motion win', () => {
    document.documentElement.setAttribute('data-motion-tier', 'subtle')
    document.documentElement.setAttribute('data-ambient-tier', 'ultra')
    document.documentElement.setAttribute('data-reduce-effects', '')
    try {
      expect(readMotionTier()).toBe('subtle')
      expect(readMotionTier({ tier: 'ultra' })).toBe('ultra')
      expect(readMotionTier({ reducedMotion: true, tier: 'ultra' })).toBe('off')
      expect(readPrefersReducedMotion()).toBe(false)
      expect(readPrefersReducedMotion(true)).toBe(true)
      expect(readPrefersReducedMotion(false)).toBe(false)
    } finally {
      document.documentElement.removeAttribute('data-motion-tier')
      document.documentElement.removeAttribute('data-ambient-tier')
      document.documentElement.removeAttribute('data-reduce-effects')
    }
  })

  it('document motion off acts as reduced motion', () => {
    document.documentElement.setAttribute('data-motion-tier', 'off')
    try {
      expect(readPrefersReducedMotion()).toBe(true)
      expect(readMotionTier({ tier: 'ultra' })).toBe('off')
      expect(readMotionTier()).toBe('off')
    } finally {
      document.documentElement.removeAttribute('data-motion-tier')
    }
  })
})
