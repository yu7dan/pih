// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: motion-engine.js (TIERS, resolveTier, getMotionTier), home-ripple-host.js (ambient scale)

export const MOTION_TIERS = ['off', 'subtle', 'standard', 'ultra'] as const
export type MotionTier = (typeof MOTION_TIERS)[number]

export const AMBIENT_TIERS = MOTION_TIERS
export type AmbientTier = MotionTier
const MOTION_TIER_SET = new Set<string>(MOTION_TIERS)

export const DEFAULT_MOTION_TIER: MotionTier = 'standard'
/** Owner decision: ambient default is `standard`, rendered as a subtle field; ripple/companions stay opt-in. */
export const DEFAULT_AMBIENT_TIER: AmbientTier = 'standard'

export type AmbientProfile = {
  intensity: number
  alphaScale: number
  auraLiftScale: number
  nebulaLiftScale: number
  prismStrength: number
  maxDpr: number
  minFrameGapMs: number
  maxFps: number
  maxCells: number
}

export const AMBIENT_PROFILES: Readonly<Record<AmbientTier, Readonly<AmbientProfile>>> =
  Object.freeze({
    off: Object.freeze({
      intensity: 0,
      alphaScale: 0,
      auraLiftScale: 0,
      nebulaLiftScale: 0,
      prismStrength: 0,
      maxDpr: 1,
      minFrameGapMs: 0,
      maxFps: 0,
      maxCells: 0
    }),
    subtle: Object.freeze({
      intensity: 0.18,
      alphaScale: 0.55,
      auraLiftScale: 0.5,
      nebulaLiftScale: 0.4,
      prismStrength: 0.25,
      maxDpr: 1,
      minFrameGapMs: 66,
      maxFps: 15,
      maxCells: 2400
    }),
    standard: Object.freeze({
      intensity: 0.32,
      alphaScale: 0.78,
      auraLiftScale: 0.72,
      nebulaLiftScale: 0.68,
      prismStrength: 0.55,
      maxDpr: 1.5,
      minFrameGapMs: 33,
      maxFps: 30,
      maxCells: 4200
    }),
    ultra: Object.freeze({
      intensity: 0.62,
      alphaScale: 1,
      auraLiftScale: 1,
      nebulaLiftScale: 1,
      prismStrength: 1,
      maxDpr: 2,
      minFrameGapMs: 16,
      maxFps: 60,
      maxCells: 6000
    })
  })

export function isMotionTier(value: unknown): value is MotionTier {
  return typeof value === 'string' && MOTION_TIER_SET.has(value)
}

export function isAmbientTier(value: unknown): value is AmbientTier {
  return isMotionTier(value)
}

export function normalizeMotionTier(
  value: unknown,
  fallback: MotionTier = DEFAULT_MOTION_TIER
): MotionTier {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return isMotionTier(raw) ? raw : fallback
}

export function normalizeAmbientTier(
  value: unknown,
  fallback: AmbientTier = DEFAULT_AMBIENT_TIER
): AmbientTier {
  return normalizeMotionTier(value, fallback)
}

export function resolveMotionTier(
  tier?: unknown,
  reducedMotion = false,
  fallback: MotionTier = DEFAULT_MOTION_TIER
): MotionTier {
  if (reducedMotion) {
    return 'off'
  }
  return normalizeMotionTier(tier, fallback)
}

export function resolveAmbientTier(
  tier?: unknown,
  reducedMotion = false,
  fallback: AmbientTier = DEFAULT_AMBIENT_TIER
): AmbientTier {
  if (reducedMotion) {
    return 'off'
  }
  return normalizeAmbientTier(tier, fallback)
}

export function motionAllowsSprings(tier: MotionTier): boolean {
  return tier === 'standard' || tier === 'ultra'
}

export function motionAllowsTween(tier: MotionTier): boolean {
  return tier !== 'off'
}

export function motionAllowsAmbient(tier: MotionTier): boolean {
  return tier !== 'off'
}

export function ambientProfile(tier: AmbientTier): Readonly<AmbientProfile> {
  return AMBIENT_PROFILES[tier]
}

/** Accepts 0–1 ratios or 0–100 percentages (Prism ambient slider values). */
export function normalizeAmbientIntensity(value: unknown, fallback = 1): number {
  if (value === null || value === undefined || value === '') {
    return fallback
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return fallback
  }
  if (parsed <= 0) {
    return 0
  }
  if (parsed > 1) {
    return Math.min(1, parsed / 100)
  }
  return parsed
}
