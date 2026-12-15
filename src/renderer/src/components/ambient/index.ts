// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
export { AmbientCanvas, type AmbientCanvasProps } from './AmbientCanvas'
export {
  bindAmbientEnvironment,
  ambientNow,
  type AmbientEnvironmentHandlers,
  type AmbientEnvironmentOptions
} from './ambient-environment'
export { createAmbientController } from './ambient-controller'
export {
  createAmbientEngine,
  type AmbientDrawState,
  type AmbientEngine,
  type AmbientEngineOptions
} from './ambient-engine'
export {
  mixRgb,
  paintAuraGlow,
  paintNebula,
  rgba,
  type AmbientColors,
  type AmbientPaintContext,
  type AmbientPalette
} from './ambient-paint'
export { buildAmbientStats } from './ambient-stats'
export type {
  AmbientController,
  AmbientControllerOptions,
  AmbientControllerState,
  AmbientSleepReason,
  AmbientStats
} from './ambient-types'
export {
  AURA_COMPLETE_MS,
  AURA_DECISION_CLEAR_MS,
  AURA_DECISION_MS,
  AURA_ERROR_MS,
  AURA_FOCUS_FADE_MS,
  AURA_HEIGHT_RATIO,
  AURA_IDLE_MS,
  AURA_LONG_COMPLETE_MS,
  AURA_LONG_THRESHOLD_MS,
  AURA_START_MS,
  advanceAuraState,
  computeAuraOptics,
  createAuraState,
  type AuraAdvanceInput,
  type AuraAdvanceResult,
  type AuraOptics,
  type AuraPhase,
  type AuraSessionState,
  type AuraState,
  type AuraStyle
} from './aura'
export { sessionToAuraPhase, stillAuraOptics } from './ambient-aura-bridge'
export {
  RIPPLE,
  cloudClear,
  computeNebulaLobes,
  fastTanh,
  fractalNoise,
  glyphCharAt,
  glyphIndex,
  hash2d,
  parseCssColorToRgb,
  patchClear,
  smooth01,
  spectrumRgb,
  valueNoise,
  type NebulaLobe,
  type Rgb
} from './ripple-noise'
export { createWaveField, type WaveField } from './ripple-wave-field'
export { createWaveGrid, type WaveGrid } from './ripple-wave-grid'
export { buildDisturbSource, buildSkimmerSource, type WaveSource } from './ripple-wave-sources'
