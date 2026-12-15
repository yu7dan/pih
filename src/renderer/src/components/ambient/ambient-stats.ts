// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: home-ripple-host.js (performance stats)

import { ambientProfile, type AmbientTier } from '@/lib/motion'
import type { AmbientEngine } from './ambient-engine'
import type { AmbientControllerState, AmbientSleepReason, AmbientStats } from './ambient-types'

export function buildAmbientStats(input: {
  state: AmbientControllerState
  sleepReason: AmbientSleepReason
  tier: AmbientTier
  engine: AmbientEngine
  frames: number
  width: number
  height: number
  dpr: number
  interactive: boolean
}): AmbientStats {
  const profile = ambientProfile(input.tier)
  return {
    state: input.state,
    sleepReason: input.sleepReason,
    tier: input.tier,
    engineMode: input.engine.mode,
    frames: input.frames,
    width: input.width,
    height: input.height,
    dpr: input.dpr,
    maxFps: profile.maxFps,
    minFrameGapMs: profile.minFrameGapMs,
    maxCells: profile.maxCells,
    interactive: input.interactive
  }
}
