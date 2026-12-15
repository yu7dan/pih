// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
export {
  SPRING_PRESETS,
  springDurationMs,
  springLinear,
  springPresetConfig,
  type SpringConfig,
  type SpringLinearOptions,
  type SpringLinearResult,
  type SpringPresetName
} from './spring'
export {
  AMBIENT_PROFILES,
  AMBIENT_TIERS,
  DEFAULT_AMBIENT_TIER,
  DEFAULT_MOTION_TIER,
  MOTION_TIERS,
  ambientProfile,
  isAmbientTier,
  isMotionTier,
  motionAllowsAmbient,
  motionAllowsSprings,
  motionAllowsTween,
  normalizeAmbientIntensity,
  normalizeAmbientTier,
  normalizeMotionTier,
  resolveAmbientTier,
  resolveMotionTier,
  type AmbientProfile,
  type AmbientTier,
  type MotionTier
} from './tiers'
export {
  AMBIENT_TIER_ATTRIBUTE,
  MOTION_TIER_ATTRIBUTE,
  OFFSCREEN_MOTION_SELECTOR,
  REDUCED_MOTION_QUERY,
  REDUCE_EFFECTS_ATTRIBUTE,
  isDocumentHidden,
  isMotionOffscreen,
  readAmbientTier,
  readDocumentAmbientTier,
  readDocumentMotionTier,
  readMotionTier,
  readPrefersReducedMotion,
  readReduceEffects,
  subscribeMotionPreferences,
  supportsLinearCss,
  type AmbientReadOptions,
  type MotionReadOptions
} from './environment'
export {
  animateSpring,
  commitFinalSpringStyles,
  noopSpringHandle,
  resolveAnimateTier,
  staggerSpring,
  type SpringAnimateOptions,
  type SpringHandle,
  type SpringKeyframe,
  type SpringKeyframes,
  type StaggerGroup,
  type StaggerOptions
} from './animate'
export { glideIndicator, type RectInput, type RectLike } from './glide'
export {
  MAX_STREAM_FADE_RANGES,
  STREAM_FADE_MS,
  STREAM_FADE_STEPS,
  STREAM_FADE_STEP_MS,
  STREAM_HIGHLIGHT_NAMES,
  canCoalesceStreamFade,
  fadeBucketForAge,
  hasVisibleStreamText,
  isStreamFadeComplete,
  nextStreamFadeDueAt,
  type StreamFadeItem,
  type StreamFadeOptions,
  type StreamHighlightBackend,
  type StreamHighlightBucket
} from './stream-fade'
export { createStreamFadeController, type StreamFadeController } from './stream-fade-controller'
export {
  SMOOTH_CARET_ATTRIBUTE,
  SMOOTH_CARET_CLASS,
  SMOOTH_CARET_HOST_ATTRIBUTE,
  SMOOTH_CARET_TYPING_ATTRIBUTE,
  SMOOTH_CARET_VISIBLE_ATTRIBUTE,
  caretTypingDurationMs,
  classifyCaretInput,
  computeCaretBox,
  computeCaretMetrics,
  shouldAnimateCaretInput,
  snapDevicePx,
  type CaretBox,
  type CaretBoxInput,
  type CaretInputEvent,
  type CaretInputKind,
  type CaretMetrics,
  type CaretRect,
  type CaretSnapshot
} from './smooth-caret-geometry'
export {
  createSmoothCaretController,
  type SmoothCaretController,
  type SmoothCaretOptions
} from './smooth-caret'
