// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: home-ripple-host.js (lifecycle state), ripple-core.js (engine surface)

import type { AmbientTier } from '@/lib/motion'
import type { AuraSessionState, AuraStyle } from './aura'
import type { AmbientEngine, AmbientEngineOptions } from './ambient-engine'
import type { AmbientColors, AmbientPalette } from './ambient-paint'

export type AmbientControllerState = 'disabled' | 'still' | 'running' | 'sleeping' | 'disposed'

export type AmbientSleepReason =
  | ''
  | 'disabled'
  | 'tier-off'
  | 'reduced-motion'
  | 'reduced-effects'
  | 'hidden'
  | 'offscreen'
  | 'blur'
  | 'idle'
  | 'disposed'

export type AmbientControllerOptions = {
  canvas: HTMLCanvasElement
  host?: HTMLElement | null
  document?: Document | null
  window?: Window | null
  tier?: AmbientTier
  enabled?: boolean
  /** Opt-in pointer ripple; default false so ambient stays quiet. */
  interactive?: boolean
  sessionState?: AuraSessionState
  auraStyle?: AuraStyle
  reducedMotion?: boolean
  still?: boolean
  dark?: boolean
  palette?: AmbientPalette
  colors?: Partial<AmbientColors>
  observeIntersection?: boolean
  pauseOnBlur?: boolean
  now?: () => number
  requestFrame?: (callback: (timestamp: number) => void) => number
  cancelFrame?: (id: number) => void
  engineFactory?: (options: AmbientEngineOptions) => AmbientEngine
}

export type AmbientStats = {
  state: AmbientControllerState
  sleepReason: AmbientSleepReason
  tier: AmbientTier
  engineMode: '2d' | 'none'
  frames: number
  width: number
  height: number
  dpr: number
  maxFps: number
  minFrameGapMs: number
  maxCells: number
  interactive: boolean
}

export type AmbientController = {
  refresh: () => void
  resize: (width: number, height: number, dpr?: number) => void
  setTier: (tier: AmbientTier) => void
  setEnabled: (enabled: boolean) => void
  setSessionState: (state: AuraSessionState) => void
  getStats: () => AmbientStats
  getEngine: () => AmbientEngine
  dispose: () => void
}
