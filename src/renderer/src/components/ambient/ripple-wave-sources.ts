// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: ripple-core.js (createWaveField disturb/skimmer source construction)

import { RIPPLE } from './ripple-noise'

export type WaveSource = {
  column: number
  row: number
  time: number
  delay: number
  duration: number
  radiusScale: number
  amplitudeScale: number
  frequency: number
  skimmer: boolean
}

export type WaveDisturbOptions = {
  wake?: boolean
  speedNorm?: number
  duration?: number
  radiusScale?: number
  amplitudeScale?: number
  frequency?: number
  loadWeight?: number
  delay?: number
}

function positive(value: unknown, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function nonNegative(value: unknown, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback
}

export function buildDisturbSource(
  column: number,
  row: number,
  options: WaveDisturbOptions | null | undefined,
  random: () => number,
  injectGain: number
): WaveSource {
  const opts = options && typeof options === 'object' ? options : null
  const duration = positive(opts?.duration, (2 + Math.floor(random() * 2)) / RIPPLE.sourceFrequency)
  return {
    column,
    row,
    time: 0,
    delay: positive(opts?.delay, 0),
    duration,
    radiusScale: positive(opts?.radiusScale, 0.78 + random() * 0.92),
    amplitudeScale: nonNegative(opts?.amplitudeScale, 0.78 + random() * 0.72) * injectGain,
    frequency: positive(opts?.frequency, RIPPLE.sourceFrequency),
    skimmer: false
  }
}

export function buildSkimmerSource(
  column: number,
  row: number,
  amplitudeScale: number
): WaveSource {
  const duration = 0.105
  return {
    column,
    row,
    time: 0,
    delay: 0,
    duration,
    radiusScale: 0.52,
    amplitudeScale,
    frequency: 1.5 / duration,
    skimmer: true
  }
}
