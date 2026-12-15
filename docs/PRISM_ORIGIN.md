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

| Pih file                                                  | Prism upstream path                                                                                                                        | Upstream commit                            | Modification date | Summary of changes                                                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `src/renderer/src/assets/themes/prism-palettes.css`       | `style.css` (four palette blocks) + `src/theme/prism-theme-tokens.css` (L1 semantic values)                                                | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Adapted four palettes to Pih semantic tokens; contrast-safe primaries/status and single-hue rims; host selectors dropped. |
| `src/renderer/src/assets/themes/prism-optics.css`         | `style.css` (glass/frost, light-edge/sheen, smoked/faceted, rim/specular recipes) + `src/theme/prism-theme-tokens.css` (shadow/rim tokens) | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Rewrote as Pih-namespaced `--pih-*` L2 material tokens and `.pih-*` utilities; reduced-transparency fallbacks.            |
| `src/renderer/src/assets/themes/prism-theme-previews.css` | `style.css` (four palette preview values)                                                                                                  | `41c40706f41fc8d17abb132ff6c3e167800d33c9` | 2026-12-15        | Adapted palette preview swatches for the Pih settings picker.                                                             |

## Rules

1. Record every adapted source, token file, stylesheet, fixture-derived asset and embedded art asset before merging its packet.
2. Name the upstream path and commit actually read; re-check upstream before porting each packet.
3. Never ship Prism brand assets (`assets/logo.svg`, screenshots) as Pih identity; never port Google/Gemini/Anthropic/Claude brand artwork.
4. Never port Prism host-injection code (`inject.js`, `ui-runtime.js`, `remove.js`, `cdp.js`, sidecars/daemon, channel compiler, host DOM selectors, `data-ag-cs-*`, `__agPrism*`).
5. Do not remove or alter existing Obsidian Prism copyright/license headers in adapted files.
