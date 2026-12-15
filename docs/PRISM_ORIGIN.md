# Obsidian Prism Origin Manifest

Pih Phase 2 adapts components from **Obsidian Prism** (`https://github.com/RMvdesi/obsidian-prism`), licensed `GPL-3.0-only`, Copyright (C) 2026 RMvdesi. The combined Pih distribution is `GPL-3.0-only`; see [`../LICENSE`](../LICENSE), [`../NOTICE`](../NOTICE) and [`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).

This manifest records every Prism-derived or adapted file so the GPL-3.0 §5(a) modification-marking obligation and Prism's `NOTICE` §1(c) requirement are auditable.

## Upstream reference

- Repository: `https://github.com/RMvdesi/obsidian-prism`
- Version inspected: `1.1.0-beta.5`
- Commit: `41c40706f41fc8d17abb132ff6c3e167800d33c9`
- License: `GPL-3.0-only` (Copyright (C) 2026 RMvdesi)
- P0 status: legal/brand foundation only; **no Prism source code is vendored in P0**. Entries below are added as P1–P6 port or adapt code/assets.

## Required per-file header

Use this header on every ported/modified TS/TSX/JS/CSS file. Keep any original copyright/license header intact above or below it.

```text
// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: <short summary of changes>.
```

For CSS use `/* ... */`; for JSON, images, or other binary-adjacent assets add a sidecar notice or record the file in this manifest with the same origin/commit/date/change statement.

## Ported files

| Pih file                                                    | Prism upstream path                                                                                                                        | Upstream commit                            | Modification date | Summary of changes                                                                                                                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/renderer/src/assets/themes/prism-palettes.css`         | `style.css` (four palette blocks) + `src/theme/prism-theme-tokens.css` (L1 semantic values)                                                | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Adapted four palettes to Pih semantic tokens; contrast-safe primaries/status and single-hue rims; host selectors dropped.                                                    |
| `src/renderer/src/assets/themes/prism-optics.css`           | `style.css` (glass/frost, light-edge/sheen, smoked/faceted, rim/specular recipes) + `src/theme/prism-theme-tokens.css` (shadow/rim tokens) | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Rewrote as Pih-namespaced `--pih-*` L2 material tokens and `.pih-*` utilities; reduced-transparency fallbacks.                                                               |
| `src/renderer/src/assets/themes/prism-theme-previews.css`   | `style.css` (four palette preview values)                                                                                                  | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Adapted palette preview swatches for the Pih settings picker.                                                                                                                |
| `src/renderer/src/components/companions/companion-atlas.ts` | `dual-mascot-rig.js` (four-species pixel atlas `c/k/d/w` + symbols, palettes and decoder)                                                  | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Extracted four-species pixel art, palettes and decode helpers; dropped props, mini sprites, seasonal overlays, host selectors and Antigravity hooks; neutral species labels. |
| `src/renderer/src/components/companions/companion-art.ts`   | `dual-mascot-rig.js` (layer compositor, frame selection and pixel draw loop)                                                               | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Adapted idle/blink/happy/hop layer composition and canvas pixel drawing for Pih's click-through companion overlay; dropped poses, props and host bindings.                   |

## Rules

1. Record every adapted source, token file, stylesheet, fixture-derived asset and embedded art asset before merging its packet.
2. Name the upstream path and commit actually read; re-check upstream before porting each packet.
3. Never ship Prism brand assets (`assets/logo.svg`, screenshots) as Pih identity; never port Google/Gemini/Anthropic/Claude brand artwork.
4. Never port Prism host-injection code (`inject.js`, `ui-runtime.js`, `remove.js`, `cdp.js`, sidecars/daemon, channel compiler, host DOM selectors, `data-ag-cs-*`, `__agPrism*`).
5. Do not remove or alter existing Obsidian Prism copyright/license headers in adapted files.

## Companion asset provenance & trademark audit (P5)

`src/renderer/src/components/companions/**` ports Prism's pixel companion renderer and embedded pixel art from `dual-mascot-rig.js` (commit `41c40706`, GPL-3.0-only, Copyright (C) 2026 RMvdesi). Prism's `NOTICE`/`THIRD_PARTY_NOTICES.md` credit its absorbed MIT components: `0DNANCY/agy-claude-style` (MIT) for the pixel mascot rig foundation and `wp3171216237/dsh-TUI` (MIT, Copyright (c) 2026 chimney) for the Deepy whale silhouette/palette/water-spout concept, with `claudenoshujin/claude-web` credited as clean-room interaction inspiration. No source code was copied from those projects directly; the art ships as part of Prism's GPL-3.0-only rig.

Audit result: the four retained species (`crab`, `cat`, `dragon`, `whale`) use Prism's original/adapted pixel grammar under GPL-3.0-only with MIT-compatible upstream credits. Pih ships no Prism brand assets (`assets/logo.svg`, screenshots), no Google/Gemini/Anthropic/Claude brand artwork, and no host-injection code. Pih renamed the visible species labels to neutral English terms (Crab/Cat/Dragon/Whale) in `companion-art.ts` and dropped Prism's props, mini sprites, seasonal overlays and host bindings to keep the easter egg self-contained and non-intrusive.
