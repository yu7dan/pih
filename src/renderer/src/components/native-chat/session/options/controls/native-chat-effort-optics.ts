// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: motion-time cut-crystal glints, proximity wake and
// deterministic effort starfield mapped onto Pi's thinking levels; host geometry hooks dropped.
// Upstream: crystal-prism-core.js (GLINT_ANCHORS, glintIntensityAt, computeProximityFactor)
// and vendor/effort-slider/upstream-client.js (starfield particles, starHash01).

export const EFFORT_PROXIMITY_RADIUS_PX = 105
export const EFFORT_STARFIELD_COUNT = 22

export type EffortGlintAnchor = {
  u: number
  v: number
  freq: number
  phase: number
  wobFreq: number
  wobAmp: number
  wobPhase: number
  scale: number
}

export const EFFORT_GLINT_ANCHORS: readonly EffortGlintAnchor[] = Object.freeze([
  {
    u: 0.17,
    v: 0.3,
    freq: 0.2718282,
    phase: 0.15,
    wobFreq: 0.0713,
    wobAmp: 0.55,
    wobPhase: 0.4,
    scale: 1
  },
  {
    u: 0.41,
    v: 0.64,
    freq: 0.381966,
    phase: 1.72,
    wobFreq: 0.0527,
    wobAmp: 0.62,
    wobPhase: 2.1,
    scale: 0.92
  },
  {
    u: 0.63,
    v: 0.32,
    freq: 0.2236068,
    phase: 3.29,
    wobFreq: 0.0891,
    wobAmp: 0.48,
    wobPhase: 4.3,
    scale: 1.05
  },
  {
    u: 0.83,
    v: 0.62,
    freq: 0.3141593,
    phase: 4.86,
    wobFreq: 0.0618,
    wobAmp: 0.58,
    wobPhase: 5.6,
    scale: 0.88
  }
])

/** Reduced-motion final glint values, straight from Prism's static fallback. */
export const EFFORT_REDUCED_GLINT_INTENSITY: readonly number[] = Object.freeze([0, 0.42, 0.24, 0])

const TWO_PI = Math.PI * 2

export function effortGlintIntensityAt(anchor: EffortGlintAnchor, timeSeconds: number): number {
  const wobble = anchor.wobAmp * Math.sin(timeSeconds * TWO_PI * anchor.wobFreq + anchor.wobPhase)
  const wave = Math.sin(timeSeconds * TWO_PI * anchor.freq + anchor.phase + wobble)
  return wave > 0 ? wave ** 16 : 0
}

export function effortGlintIntensities(timeSeconds: number, reducedMotion: boolean): number[] {
  if (reducedMotion) {
    return [...EFFORT_REDUCED_GLINT_INTENSITY]
  }
  const time = Math.max(0, Number.isFinite(timeSeconds) ? timeSeconds : 0)
  return EFFORT_GLINT_ANCHORS.map((anchor) => effortGlintIntensityAt(anchor, time))
}

/** Prism's rounded-capsule proximity wake factor, 0 far away and 1 inside the capsule. */
export function effortProximityFactor(
  localX: number,
  localY: number,
  width: number,
  height: number,
  radius = EFFORT_PROXIMITY_RADIUS_PX
): number {
  if (!Number.isFinite(localX) || !Number.isFinite(localY) || localX < -2000 || localY < -2000) {
    return 0
  }
  const w = Math.max(2, Number(width) || 0)
  const h = Math.max(2, Number(height) || 0)
  const r = Math.max(1, Number(radius) || EFFORT_PROXIMITY_RADIUS_PX)
  const capR = Math.min(w, h) * 0.5
  const cx = localX - w * 0.5
  const cy = localY - h * 0.5
  const dx = Math.max(0, Math.abs(cx) - Math.max(0, w * 0.5 - capR))
  const dist = Math.hypot(dx, Math.abs(cy)) - capR
  if (dist <= 0) {
    return 1
  }
  if (dist >= r) {
    return 0
  }
  const u = 1 - dist / r
  return u * u * (3 - 2 * u)
}

function starHash01(index: number, salt: number): number {
  const value = ((index + 1) * salt * 2654435761) % 4294967296
  return ((value >>> 8) % 1000) / 1000
}

export type EffortStar = {
  id: number
  /** Vertical position across the track, in percent. */
  y: number
  /** Phase across the sweep so stars do not move as one sheet. */
  phase: number
  /** Energy at which the star starts to light up (0..1). */
  threshold: number
  brightness: number
}

const STAR_SLOTS = [10, 21, 1, 8, 19, 6, 17, 4, 15, 2, 13, 20, 0, 11, 18, 9, 16, 7, 14, 5, 12, 3]
const GOLDEN_RATIO = 0.6180339887498949
const STARFIELD_MIN = 0.5

function buildEffortStarfield(count: number): readonly EffortStar[] {
  const starCount = Math.max(0, Math.floor(count))
  if (starCount === 0) {
    return []
  }
  const stars: EffortStar[] = Array.from({ length: starCount }, (_, id) => ({
    id,
    y: 50,
    phase: ((id + 1) * GOLDEN_RATIO) % 1,
    threshold: starCount <= 1 ? 0 : id / starCount,
    brightness: Math.round((STARFIELD_MIN + (1 - STARFIELD_MIN) * starHash01(id, 61)) * 1000) / 1000
  }))
  const byPhase = stars.map((star) => star.id).sort((a, b) => stars[a].phase - stars[b].phase)
  for (let rank = 0; rank < starCount; rank += 1) {
    const star = stars[byPhase[rank]]
    const slot = STAR_SLOTS[rank % STAR_SLOTS.length] ?? 0
    const y = starCount === 1 ? 50 : 8 + (slot / (STAR_SLOTS.length - 1)) * 84
    star.y = Math.round(y * 100) / 100
  }
  return Object.freeze(stars)
}

export const EFFORT_STARFIELD: readonly EffortStar[] = buildEffortStarfield(EFFORT_STARFIELD_COUNT)

/** 0 at off/first level, 1 at max; drives crystal energy, star opacity and glint strength. */
export function effortOpticalEnergy(index: number, count: number): number {
  if (count <= 0 || index < 0) {
    return 0
  }
  if (count === 1) {
    return 1
  }
  return Math.min(1, Math.max(0, index / (count - 1)))
}

export function effortStarOpacity(star: EffortStar, energy: number): number {
  const lit = Math.min(1, Math.max(0, energy))
  if (lit <= 0) {
    return 0
  }
  const thresholdFade = star.threshold > lit ? 0.18 : 1
  return Number((star.brightness * (0.25 + 0.75 * lit) * thresholdFade).toFixed(3))
}
