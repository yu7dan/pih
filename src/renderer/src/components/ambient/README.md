<!-- Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15 -->

# Pih ambient layer (`components/ambient`)

Pih-native adaptation of Obsidian Prism's ripple/aura/caret ambience (commit `41c40706`,
v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — modified for Pih on 2026-12-15. No Antigravity host
selectors, no wallpaper/omni/mascot host code, zero new dependencies.

## What it contains

- `ripple-noise.ts` — Prism `RIPPLE` constants, deterministic hash/value/fractal noise, glyph
  picker, cloud/patch clear masks, spectrum palettes, nebula lobe math, CSS color parser.
- `ripple-wave-grid.ts` / `ripple-wave-field.ts` / `ripple-wave-sources.ts` — 24-source damped
  wave field (`createWaveField`, `disturb`, `skimmer`, `advance`) with speed/damping/cell caps.
- `aura.ts` + `ambient-aura-bridge.ts` — conversation aura optics (`computeAuraOptics`) and pure
  phase reducer (`advanceAuraState`) driven by Pi session state `idle | working | needs-input | error | done`.
- `ambient-engine.ts` + `ambient-paint.ts` — Canvas 2D glyph/aura/nebula renderer (graceful no-op
  when `getContext('2d')` is unavailable), palette modes `mono | aura | prism | nebula | spectrum`,
  `resize`, `draw`, `disturb`, `skimmer`, `sleep`, `wake`, `releaseBackingStore`, `dispose`.
- `ambient-controller.ts` + `ambient-environment.ts` + `ambient-stats.ts` — lifecycle: perf-capped
  rAF loop, hidden-tab sleep, IntersectionObserver offscreen pause, optional blur pause, backing-store
  release/restore, static final frame for reduced motion / reduced effects, tier change refresh.
- `AmbientCanvas.tsx` — React host (`data-slot="ambient-canvas"`, `data-motion="ambient"`), mounts
  lazily in an effect, disposes on unmount. Defaults: `tier` resolved from `<html data-ambient-tier>`
  then `ultra`, `palette="prism"` with theme-derived colors, `interactive` pointer ripple on.

## Exported APIs (`./index.ts`)

- Host: `AmbientCanvas`, `AmbientCanvasProps`.
- Controller: `createAmbientController`, `AmbientController`, `AmbientControllerOptions`,
  `AmbientControllerState`, `AmbientSleepReason`, `AmbientStats`, `buildAmbientStats`.
- Engine: `createAmbientEngine`, `AmbientEngine`, `AmbientEngineOptions`, `AmbientDrawState`,
  `AmbientPalette`, `AmbientColors`.
- Aura: `createAuraState`, `advanceAuraState`, `computeAuraOptics`, `stillAuraOptics`,
  `sessionToAuraPhase`, `AURA_*` duration constants, `AuraPhase`, `AuraSessionState`, `AuraStyle`,
  `AuraState`, `AuraOptics`.
- Field math: `RIPPLE`, `hash2d`, `valueNoise`, `fractalNoise`, `glyphIndex`, `glyphCharAt`,
  `cloudClear`, `patchClear`, `spectrumRgb`, `computeNebulaLobes`, `parseCssColorToRgb`,
  `createWaveField`, `createWaveGrid`, `buildDisturbSource`, `buildSkimmerSource`.

## Tier / performance contract

| Tier              | Intensity | Max FPS | Min frame gap | Max DPR | Max cells |
| ----------------- | --------- | ------- | ------------- | ------- | --------- |
| `off`             | 0         | 0       | —             | 1       | 0         |
| `subtle`          | 0.18      | 15      | 66 ms         | 1       | 2400      |
| `standard`        | 0.32      | 30      | 33 ms         | 1.5     | 4200      |
| `ultra` (default) | 0.62      | 60      | 16 ms         | 2       | 6000      |

`off` / reduced motion / reduced effects render no animation loop: reduced motion draws one static
final frame (`state: 'still'`), reduced effects draws a still low-cost frame. Hidden tabs, offscreen
observers and blur put the controller to sleep at 0 fps and release the canvas backing store; wake
restores size and resumes. `dispose()` is idempotent and removes listeners, observers and backing store.
