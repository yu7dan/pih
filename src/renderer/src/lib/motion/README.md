<!-- Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15 -->

# Pih motion primitives (`lib/motion`)

Pure, host-agnostic motion modules ported/adapted from Obsidian Prism (commit `41c40706`,
v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — modified for Pih on 2026-12-15. No new dependency,
no React required, no Prism/Antigravity selectors.

## Tiers and defaults

| Setting                      | Values                                                       | Default    | Meaning                                                                                 |
| ---------------------------- | ------------------------------------------------------------ | ---------- | --------------------------------------------------------------------------------------- |
| `data-motion-tier`           | `off` / `subtle` / `standard` / `ultra`                      | `standard` | `off` = final state only; `subtle` = short tweens; `standard`/`ultra` = sampled springs |
| `data-ambient-tier`          | `off` / `subtle` / `standard` / `ultra`                      | `standard` | `standard` renders the subtle default field; `ultra` is opt-in                          |
| OS / explicit reduced motion | `prefers-reduced-motion: reduce` or `data-motion-tier="off"` | —          | Always maps to `off`; spring animators commit the final keyframe                        |
| Verify effects               | `data-reduce-effects`                                        | off        | Drops blur/heavy effects; ambient layer falls back to a static frame                    |

Ripple pointer interaction and companions are opt-in separately (`AmbientCanvas interactive={false}` by default).

## Exported APIs

- `spring.ts`: `SPRING_PRESETS` (`snappy/bouncy/default/gentle/micro/indicator` with Prism's
  stiffness/damping/mass), `springLinear(options | preset)` → `{ easing, durationMs, samples, solveAt }`,
  `springDurationMs`, `springPresetConfig`.
- `tiers.ts`: `MOTION_TIERS`, `AMBIENT_TIERS`, `DEFAULT_MOTION_TIER`, `DEFAULT_AMBIENT_TIER`,
  `AMBIENT_PROFILES`, `ambientProfile`, `normalizeMotionTier`, `normalizeAmbientTier`,
  `resolveMotionTier`, `resolveAmbientTier`, `normalizeAmbientIntensity`, `motionAllowsSprings`,
  `motionAllowsTween`, `motionAllowsAmbient`.
- `environment.ts`: `readMotionTier`, `readAmbientTier`, `readPrefersReducedMotion`,
  `readReduceEffects`, `readDocumentMotionTier`, `readDocumentAmbientTier`, `isDocumentHidden`,
  `isMotionOffscreen`, `supportsLinearCss`, `subscribeMotionPreferences`, attribute constants.
- `animate.ts`: `animateSpring` (WAAPI + `linear()` spring or 120ms subtle tween; commits final
  styles for `off`/reduced/offscreen/no-WAAPI), `staggerSpring`, `glideIndicator` (`glide.ts`),
  `commitFinalSpringStyles`, `noopSpringHandle`, `resolveAnimateTier`.
- `stream-fade.ts` + `stream-fade-controller.ts`: `STREAM_FADE_MS=300`, `STREAM_FADE_STEP_MS=60`,
  `STREAM_FADE_STEPS=5`, `MAX_STREAM_FADE_RANGES=48`, `STREAM_HIGHLIGHT_NAMES` (`pih-stream-f0…f4`),
  pure helpers (`fadeBucketForAge`, `isStreamFadeComplete`, `nextStreamFadeDueAt`,
  `hasVisibleStreamText`, `canCoalesceStreamFade`), and `createStreamFadeController` using
  progressive `CSS.highlights` (zero wrapper nodes; hidden/disabled clears).
- `smooth-caret-geometry.ts` + `smooth-caret-dom.ts` + `smooth-caret.ts`: `snapDevicePx`,
  `computeCaretMetrics`, `computeCaretBox`, `classifyCaretInput`, `shouldAnimateCaretInput`,
  `caretTypingDurationMs`, and `createSmoothCaretController` (measure/mutate split, device-pixel
  caret overlay, ResizeObserver, IME composing hides overlay, reduced motion disables overlay,
  `dispose()` removes listeners/observers/overlay).

## Consumer notes

- P3 composer: `createSmoothCaretController` / `notifyInput(event)`; disabled under reduced motion.
- P4 chat stream: `createStreamFadeController().enqueue(textNode, start, end)` for streaming text.
- P3/P5/P6: `useMotionPreferences()` / `useMotionTier()` from `components/ui/motion` to read the
  effective tiers. Keep Pih `--motion-duration-*` / `--motion-ease-*` tokens for CSS tweens.
