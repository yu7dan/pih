// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: extracted the 24-node water vial wave solver and fill
// normalization into pure helpers driven by Pi's real context usage instead of host telemetry.

import {
  contextUsageRingReadout,
  type NativeChatContextUsageSummary
} from '../../../../../shared/native-chat/native-chat-context-usage-summary'

export const CONTEXT_VIAL_WAVE_NODES = 24
const FIXED_DT = 1 / 120
const MAX_FRAME_DT = 0.05
const MAX_SUBSTEPS = 8
// Upstream vial-core.js surface wave constants.
const WAVE_SPRING = 380
const WAVE_DAMPING = 2.65
const WAVE_RESTORE = 26
const FILL_APPROACH_RATE = 6
const WAVE_HEIGHT_LIMIT = 10

export type ContextVialReadout = {
  /** Clamped 0..100, matching the accessible ring readout. */
  filledPercent: number
  /** Clamped 0..1 liquid fill for the glass tube. */
  fraction: number
  critical: boolean
  /** Null when the provider only states a percentage. */
  tokens: { used: string; window: string } | null
}

/** Real Pi context percentage → vial fill. Out-of-range or missing percentages clamp to 0..1. */
export function contextVialReadout(usage: NativeChatContextUsageSummary): ContextVialReadout {
  const ring = contextUsageRingReadout(usage)
  return {
    filledPercent: ring.filled,
    fraction: clampVialFill(ring.filled / 100),
    critical: ring.critical,
    tokens: ring.tokens
  }
}

export function clampVialFill(value: number): number {
  if (!Number.isFinite(value)) {
    return 0
  }
  return Math.min(1, Math.max(0, value))
}

export type ContextVialWaveField = {
  readonly heights: Float64Array
  readonly velocities: Float64Array
  fill: number
  targetFill: number
  setTargetFill: (fraction: number) => void
  injectSlosh: (impulse?: number) => void
  step: (dtSeconds: number) => void
  settled: () => boolean
  reset: (fraction?: number) => void
}

/** Prism's 24-node wave solver, reduced to what the composer's 2D vial needs. */
export function createContextVialWaveField(fraction = 0): ContextVialWaveField {
  const heights = new Float64Array(CONTEXT_VIAL_WAVE_NODES)
  const velocities = new Float64Array(CONTEXT_VIAL_WAVE_NODES)
  const initial = clampVialFill(fraction)
  const state: ContextVialWaveField = {
    heights,
    velocities,
    fill: initial,
    targetFill: initial,
    setTargetFill(next) {
      state.targetFill = clampVialFill(next)
    },
    injectSlosh(impulse = 1) {
      const strength = Number.isFinite(impulse) ? impulse : 0
      for (let index = 0; index < CONTEXT_VIAL_WAVE_NODES; index += 1) {
        const normalized = (index / (CONTEXT_VIAL_WAVE_NODES - 1)) * 2 - 1
        velocities[index] += normalized * strength * 18
      }
    },
    step(dtSeconds) {
      const dt = Math.min(MAX_FRAME_DT, Math.max(0.001, Number.isFinite(dtSeconds) ? dtSeconds : 0))
      let remaining = dt
      let substeps = 0
      while (remaining > 0 && substeps < MAX_SUBSTEPS) {
        const stepDt = Math.min(FIXED_DT, remaining)
        stepVialWave(state, stepDt)
        remaining -= stepDt
        substeps += 1
      }
    },
    settled() {
      if (Math.abs(state.targetFill - state.fill) >= 0.001) {
        return false
      }
      for (let index = 0; index < CONTEXT_VIAL_WAVE_NODES; index += 1) {
        if (Math.abs(heights[index]) > 0.05 || Math.abs(velocities[index]) > 0.05) {
          return false
        }
      }
      return true
    },
    reset(nextFraction = state.targetFill) {
      const snap = clampVialFill(nextFraction)
      state.fill = snap
      state.targetFill = snap
      heights.fill(0)
      velocities.fill(0)
    }
  }
  return state
}

function stepVialWave(state: ContextVialWaveField, dt: number): void {
  const { heights, velocities } = state
  const diff = state.targetFill - state.fill
  if (Math.abs(diff) < 0.00018) {
    state.fill = state.targetFill
  } else {
    state.fill += diff * Math.min(1, dt * FILL_APPROACH_RATE)
  }

  for (let index = 0; index < CONTEXT_VIAL_WAVE_NODES; index += 1) {
    const left = index > 0 ? heights[index - 1] : heights[0]
    const right =
      index < CONTEXT_VIAL_WAVE_NODES - 1
        ? heights[index + 1]
        : heights[CONTEXT_VIAL_WAVE_NODES - 1]
    velocities[index] +=
      (WAVE_SPRING * (left + right - 2 * heights[index]) -
        WAVE_DAMPING * velocities[index] -
        WAVE_RESTORE * heights[index]) *
      dt
  }

  let sum = 0
  for (let index = 0; index < CONTEXT_VIAL_WAVE_NODES; index += 1) {
    heights[index] = Math.min(
      WAVE_HEIGHT_LIMIT,
      Math.max(-WAVE_HEIGHT_LIMIT, heights[index] + velocities[index] * dt)
    )
    sum += heights[index]
  }
  const meanFix = (sum / CONTEXT_VIAL_WAVE_NODES) * 0.025
  let energy = 0
  for (let index = 0; index < CONTEXT_VIAL_WAVE_NODES; index += 1) {
    heights[index] -= meanFix
    energy += Math.abs(heights[index]) + Math.abs(velocities[index]) * 0.05
  }
  if (Math.abs(state.targetFill - state.fill) < 0.00018 && energy < 0.05) {
    heights.fill(0)
    velocities.fill(0)
  }
}

/** SVG path for the liquid surface; the component mutates a path node's `d` from this. */
export function contextVialWavePath(
  heights: ArrayLike<number>,
  width: number,
  surfaceY: number,
  amplitudeScale = 0.9
): string {
  const nodes = heights.length
  if (nodes < 2) {
    return `M0 ${surfaceY.toFixed(2)} L${width} ${surfaceY.toFixed(2)}`
  }
  let path = ''
  for (let index = 0; index < nodes; index += 1) {
    const x = (index / (nodes - 1)) * width
    const height = Number.isFinite(heights[index]) ? heights[index] : 0
    const y = surfaceY + height * amplitudeScale
    path += index === 0 ? `M${x.toFixed(2)} ${y.toFixed(2)}` : ` L${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return path
}
