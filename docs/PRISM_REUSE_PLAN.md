# Obsidian Prism Reuse Plan — GPL-3.0 Compliance, Inventory & Pih Integration

Status: Phase 1 decision/planning document for owner review (baseline `main` at `deff66c3`, Waves 1–4 complete). Docs only; **no source, license, or vendored code changes in this phase**.

Owner decision: Pih will **directly reuse code** from **Obsidian Prism** (`https://github.com/RMvdesi/obsidian-prism`, `GPL-3.0-only`). Consequences documented here: Pih as a combined distribution becomes **GPL-3.0-only** (MIT Orca code is GPL-compatible; the combined Pih work is GPL-3.0-only); `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES`, attribution, and modification marking must be preserved; the repo stays public so source availability is satisfied.

Inspection source (cloned to `/tmp/obsidian-prism` for reading only, not vendored):

- Repository: `https://github.com/RMvdesi/obsidian-prism`
- Version: `1.1.0-beta.5` (`package.json`, `plugin.json`)
- Commit: `41c40706f41fc8d17abb132ff6c3e167800d33c9` (2026-12-15 18:12:21 +0800, `chore(release): prepare v1.1.0-beta.5`)
- License: `GPL-3.0-only`, Copyright (C) 2026 RMvdesi
- Companion docs: [BRAND_MAP.md](./BRAND_MAP.md) and [PI_FIRST_DESIGN_LANGUAGE.md](./PI_FIRST_DESIGN_LANGUAGE.md).

---

## 1. What we take and what we do not

**Take (「全要」 from the owner's Prism list):**

- Optical details: 512K context vial (adapted to Pi's real context window), effort slider / cut-crystal, frosted/glass layers, light-edge textures, smoked/faceted surfaces, rim/ambient optics.
- All four themes: **Obsidian Dark**, **Warm Charcoal**, **Daylight Crystal**, **Warm Alabaster** — adapted and optional, preserving Pih's monochrome foundations where appropriate.
- Damped-spring motion engine ideas/presets, ripple/ambient field, stream choreography (ink fade), smooth typing caret.
- Pixel companions / mascots and their habitat/bond pieces as a **default-off optional easter egg**.
- Supporting optical tokens/recipes from the Prism dock/design system where they map to Pih's React settings surfaces.

**Do not take as-is:**

- Antigravity host injection code (`inject.js`, `ui-runtime.js`, `remove.js`, `cdp.js`, `sidecars/daemon/**`, `src/daemon/**`, `src/cdp/**`, `src/channels/**`, `src/compiler/**`, `src/dlc/**`, `src/security/**`, `installer/**`, host DOM selectors, `MutationObserver`/CDP bindings, `__agPrism*`, `data-ag-cs-*` `!important` overrides). It is built for a different app and cannot run against Pih's React renderer.
- Prism brand assets/logo as Pih identity; Prism screenshots as Pih marketing assets.
- Prism's Antigravity-only modules not needed for the owner's Prism list: thought translator, Omni viewer/loopback gateway, wallpaper studio, periodic model picker (optional later), prompt enhancer/suggester, context guard, composer drafts, side-panel vertical tabs, custom assets/fonts, side stage, codex flow, project partitions, inline diff (Pih already has diff), host i18n packs. See §4 for the explicit out-of-scope list.
- Any third-party brand artwork (Google/Gemini spark, Anthropic/Claude mascot art, etc.) without a separate legal/trademark review.

---

## 2. GPL-3.0 compliance plan

### 2.1 Current state (baseline `deff66c3`)

- `LICENSE`: MIT License, `Copyright (c) 2026 Lovecast Inc. (upstream Orca — https://github.com/stablyai/orca)` + `Copyright (c) 2026 Pih Contributors (https://github.com/yu7dan/pih)`.
- `THIRD_PARTY_NOTICES.md`: Pih derivative notice + Orca MIT snapshot (`decedf761654564b1912016e0bfb5ce8e4bd0e51`) and MIT text.
- No root `NOTICE`.
- Existing bundled third-party licenses live under `resources/licenses/**` (ripgrep, heic-to, emojibase-data, scowl, shadcn, etc.) and must be preserved.

### 2.2 Required changes (owned by Phase 2 packet P0, before any Prism-derived source merges)

| Item | Required action |
| --- | --- |
| **Root `LICENSE`** | Replace with the full **GNU GPL v3.0 (`GPL-3.0-only`)** license text for the combined Pih work, with a Pih copyright line (e.g. `Copyright (C) 2026 Pih Contributors`) and a note that the work includes components from Orca (MIT) and Obsidian Prism (GPL-3.0-only). Do not present the combined work as MIT-only. Keep Orca's MIT license text in `THIRD_PARTY_NOTICES.md` (and optionally `LICENSES/MIT-Orca.txt`) so the MIT notice is not lost. Update `package.json` `license` to `GPL-3.0-only` if/when set; update docs/site footer/legal if it states MIT. |
| **New root `NOTICE`** | Preserve Obsidian Prism's `NOTICE` requirements under GPL-3.0 sections 4, 5, 7: (a) copyleft/source availability — combined/derivative work distributed under GPL-3.0 with complete corresponding source publicly available; (b) preservation of copyright and attribution notices — retain Prism `NOTICE`, `THIRD_PARTY_NOTICES.md`, attribution to **Obsidian Prism**, author **RMvdesi**, source `https://github.com/RMvdesi/obsidian-prism`; preserve equivalent attribution in interactive About/Settings legal UI; (c) prominent modification marking and non-endorsement — changed files and distributions must state they were changed and the date; do not use "Obsidian Prism"/"RMvdesi" to endorse or promote Pih or misrepresent modified versions as official releases. Include the absorbed MIT components list and the non-affiliation/trademark disclaimer from Prism's `NOTICE`. |
| **`THIRD_PARTY_NOTICES.md`** | Rewrite header: Pih is a **GPL-3.0-only** combined work. Keep **Orca (MIT)** snapshot + full MIT text. Add **Obsidian Prism (GPL-3.0-only)** with author, source, version/commit inspected, license reference, required attribution/non-endorsement text. Add Prism's absorbed MIT components with their notices: `0DNANCY/agy-claude-style` (MIT), `ATtacK030130/antigrative-dashboard` v0.9.1 (MIT), `LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider` (MIT), `yiheng8023/antigravity-chinese` v3.3.63 (MIT, if any dictionary/asset is reused — otherwise keep credit as upstream Prism component), plus design-inspiration credits (`Nwflower/dsh-claude-style`, `Microqian2th/dsh-codex-effort-slider`, `mobius/dsh-performance-slider`, `claudenoshujin/claude-web`, `wp3171216237/dsh-TUI`) and Prism's Google/Antigravity non-affiliation disclaimer. Preserve all existing Pih bundled third-party notices (`resources/licenses/**`). |
| **README attribution section** | Add a clearly visible "Attribution & License" section (owner P7 writes README body; P0 supplies exact text): Pih is GPL-3.0-only as a combined work; built on **Orca (MIT)** (`https://github.com/stablyai/orca`, Copyright (c) 2026 Lovecast Inc.); optical UI/themes/motion/companion components adapted from **Obsidian Prism (GPL-3.0-only)** by **RMvdesi** (`https://github.com/RMvdesi/obsidian-prism`); Pi is a separate upstream project (`https://github.com/earendil-works/pi`); links to `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, and the public source repo. State non-endorsement: Pih is not an official Obsidian Prism release and is not endorsed by RMvdesi. |
| **About / Settings legal UI** | Add a legal/About surface (owner P0; `src/renderer/src/components/settings/about/**` + app menu About/Help links) showing Pih version, Pi's native desktop tagline, GPL-3.0-only combined license, Orca (MIT) attribution, Obsidian Prism (GPL-3.0-only, RMvdesi) attribution, source links, and links to `LICENSE`/`NOTICE`/`THIRD_PARTY_NOTICES.md`. Use `Orca (MIT)` exact wording so the brand scanner's existing attribution allowlist applies. |
| **Public source availability** | Keep the Pih source repository public. Every release/distribution (desktop installers, packages, future mobile if it includes Prism-derived code) must provide complete corresponding source and license/notice files. No closed-source repackaging. Add a release checklist item to verify notices are included in packaged artifacts. |
| **Per-file modification marking** | Required by GPL-3.0 §5(a) and Prism `NOTICE` §1(c). Every Prism-derived/modified file must carry a prominent header with origin, copyright, license, modification statement, and date. Template for TS/TSX/JS/CSS: |

```text
// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-MM-DD: <short summary of changes>.
```

For JSON/assets/binary-adjacent files, keep a sidecar notice or list them in the origin manifest (`NOTICE` appendix or `docs/PRISM_ORIGIN.md`, created in P0) with the same origin/date/change statement. Do not strip any original copyright/license headers. Keep a manifest mapping **Pih file → Prism upstream path → commit → modification date → summary** so the obligation is auditable.

### 2.3 Brand-leak scan / allowlist additions

The current scanner (`config/scripts/design-qa/brand-leak-scan.mjs`) only flags `\bOrca\b` and `~/.orca(?:-remote)?`. Prism attribution itself does **not** trip it:

- `Obsidian Prism`, `RMvdesi`, `github.com/RMvdesi/obsidian-prism`, `GPL-3.0-only`, and GPL license text contain no `\bOrca\b`.
- For Orca MIT attribution in new legal/About source, use the **exact established wording `Orca (MIT)`** (and `stablyai/orca` / `github.com/stablyai/orca` where needed) which is already allowed by `config/scripts/design-qa/brand-leak-allowlist.json` `stringPatterns` (`\\bOrca \\(MIT\\)`, `stablyai/orca`, `github.com/stablyai/orca`).
- If P0 adds a legal constants module under `src/shared/legal/**` that contains those exact strings and the scanner still flags a non-exact composition, add a **narrow** `pathAllowlist` entry (e.g. `^src/shared/legal/` with reason "Required upstream MIT/GPL attribution text — not product copy"). Do **not** add a bare `Orca` pattern or allowlist user-facing marketing/UI files.
- `src/renderer/src/i18n/brand-copy.test.ts` already allows `/\bOrca \(MIT\)/`; extend only with exact legal attributions if needed, never a broad allowance.
- `NOTICE`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `resources/licenses/**`, and legal attribution lines in README/`docs/readme` are **not** scanned today. If the scanner is expanded to docs, add `pathExcludes` for those legal files/directories **with reason "legal notices must quote upstream names and licenses"**; do not exclude `docs/site/content/**` product pages from brand checks.
- Never add `~/.orca` or `~/.orca-remote` to new Prism/legal text. `~/.orca-remote` remains allowlisted only for the real remote runtime path (unchanged reason).

### 2.4 What cannot be removed

- The GPL-3.0-only `LICENSE` text for the combined Pih distribution.
- Obsidian Prism's copyright/attribution (`Obsidian Prism`, `RMvdesi`, source URL), required `NOTICE` clauses (copyleft/source, attribution, modification marking, non-endorsement), and `THIRD_PARTY_NOTICES` for Prism's absorbed MIT components.
- Orca's MIT copyright/license notice (MIT is GPL-compatible; the MIT terms for Orca-derived code remain in the notices).
- Existing third-party notices/licenses under `resources/licenses/**` and other bundled dependencies.
- Per-file modification notices for changed/ported files and the public source-availability commitment.
- Equivalent attribution in interactive About/Settings legal UI where credits/notices are displayed.

If a notice is missing or an upstream file is copied without its notice, **do not ship the packet**; fix provenance first.

---

## 3. Inventory from the cloned repo (`/tmp/obsidian-prism`, commit `41c4070`)

Sizes below are `wc -l` / `wc -c` of the checked-out files. "Reuse class": **Pure/portable** = mostly self-contained logic; **Adapt** = useful but coupled to host DOM/assets and needs rearchitecture; **Host-only** = Antigravity plugin/injection/host-specific, not directly usable.

### 3.1 Motion, optics, ambient & caret

| Prism file (path, size) | What it does (from source) | Reuse class | Pih target surface & adaptation |
| --- | --- | --- | --- |
| `motion-engine.js` (329 lines, 19 KB) | Damped-spring presets (`snappy/bouncy/default/gentle/micro/indicator`), `springLinear()` (generates CSS `linear()` spring easing), `spring()`, `stagger()`, `glideIndicator()`, `triggerIcon()`, `bindMicroInteractions()`, motion tiers `off/subtle/standard/ultra`, reduced-motion checks; also host icon/button selectors. | **Adapt** (spring math/presets reusable; DOM binding host-specific) | `src/renderer/src/lib/motion/spring.ts` + `components/ui/motion/**` (P2). Port presets/math and tier semantics; drop `[data-anim-icon]`/Antigravity button bindings; keep Pih `--motion-*` tokens. |
| `ripple-core.js` (2171 lines, 108 KB) | WebGL2/2D glyph ripple field: noise/cloud/patch cell field, multiple palette modes (aura/prism/nebula/spectrum), ambient scale, draw/resize/dispose/sleep lifecycle, offscreen/reduced-motion hooks. | **Adapt** (pure-ish canvas engine; needs host selectors for target) | New `src/renderer/src/components/ambient/**` (P2) for optional home/conversation ambient. Keep WebGL/2D fallback and power-saving (`releaseBackingStore`, sleep); expose a single Pih ambient layer; default subtle/opt-in tiers. |
| `home-ripple-host.js` (525 lines, 35 KB) | Mounts ripple/glow on `.agy-home` / conversation host; selects light/dark palettes from host CSS vars; resize/performance modes. | **Host-only** (Antigravity selectors); **Adapt** for concept | Fold ambient target logic into Pih `components/ambient/**` mounted from app-shell (P6 integration); no `.agy-home` selectors. |
| `conv-aura.js` (813 lines, 50 KB) | Conversation aura phase machine (idle/running/decision/error/long-task), optics buffers, host conversation-view selectors. | **Adapt** (phase model/optics useful; selectors host-only) | Drive from Pih Pi session state (`working / needs input / error / done`) in `components/ambient/**`; render behind conversation only in ambient tiers. |
| `stream-choreography.js` (1342 lines, 66 KB) | Streaming ink fade via `CSS.highlights` (5 steps `ag-stream-f0..f4`, zero wrapper nodes), route/entry choreography, auto-unfold, lens overlays; many Antigravity `data-testid`s/selectors. | **Adapt** (highlight fade algorithm reusable; host selectors not) | `components/native-chat/messages/**`, `conversation/**`, `viewport/**` (P4): port stepHighlightFade/stream fade as progressive enhancement on Pi streaming turns/thinking rows; keep `motion-reduce`/offscreen rules; never animate whole transcript. |
| `smooth-caret.js` (579 lines, 30 KB) | FastDOM smooth typing caret for contenteditable/composer; measure vs mutate phases, geometry observers, typing-shed bridge; host layout selectors (`sidebar-split`, etc.). | **Adapt** (measure/mutate caret controller portable; host selectors drop) | `components/native-chat/composer/editor/**` (P3) via a Pih hook/controller; respects IME/composition, reduced motion; optional setting. |
| `prism-rim-canvas.js` (577 lines, 41 KB) | Canvas 2D "prism rim" light-edge / reflective gradient around composer/surfaces; palettes (`default/warm/cobalt/iris/amber/mono`), pointer proximity, 300Hz frame gap, host box selectors. | **Adapt** | Composer/edge rim in P3 (`composer/**`), optional subtle ambient; port palette params/recipe into CSS/canvas adapter; no host `data-ag-cs-prism-box` selectors. |
| `src/theme/prism-theme-tokens.css` (146 lines, 6 KB) | L1 semantic token contract (`--ag-prism-bg-canvas/elevated/card/popover/pill/hover/border-subtle/default/strong/glass-blur/sheen/shadow/text/accent/status/rim-*`) for dark, warm dark, light, alabaster, and host passthrough. | **Portable tokens (Adapt to Pih names)** | P1: map onto Pih semantic tokens in `main.css` + `assets/themes/**`; keep a Pih-namespaced `--prism-*` layer for optical internals rather than making components depend on `--ag-prism-*`. |
| `style.css` (797 minified lines, 202 KB) | Full Prism optical skin: four palettes (Obsidian Dark, Warm Charcoal, Daylight Crystal, Warm Alabaster) values, glass/frosted surfaces, smoked faceted message bubbles/cards/keycaps, light-edge/speculars, cut-crystal/run-star/rim variables, typography/controls; heavily scoped to Antigravity (`[data-ag-cs-*]`, `.agy-*`, `!important`). | **Adapt (extract values/recipes; do not copy host CSS)** | P1: extract the four palettes and material recipes into `src/renderer/src/assets/themes/prism-themes.css`; rewrite against Pih tokens/primitives; never import host `!important`/selector blocks. |
| `vendor/native-skin/native-skin-styles.js` / `native-skin-client.js` | Deferred Ch29 native-zone theme skinning (withdrawn from Prism active injection). | **Reference only** | Not a Phase 2 source; useful as a list of surfaces/zones if theme skinning expands later. |

### 3.2 Context vial, telemetry, effort slider & model glyph

| Prism file (path, size) | What it does | Reuse class | Pih target & adaptation |
| --- | --- | --- | --- |
| `vial-core.js` (836 lines, 61 KB) | Physical water vial: 24-node wave physics, tilt/slosh, drops/bubbles, WebGL2 + 2D fallback, fill normalization, mount/dispose, telemetry fill hooks. | **Adapt** (physics/mount reusable; host hooks remove) | P3: new context vial in `components/native-chat/usage/**`; drive fill from Pi's actual context usage (do not hardcode 512K); accessible ring/percent fallback; pause/release GPU when hidden/reduced motion. |
| `pulse-vial-bridge.js` (34 KB) | Bridges host telemetry to vial fill/state. | **Host-only** (Antigravity telemetry bridge) | Do not port; map from Pih Pi context usage summary / session stats instead. |
| `usage-core.js` (433 lines, 34 KB) | Host usage/quota normalization, 5h/weekly windows, formatting/locales, quota labels. | **Adapt** (metric formatting concepts only) | Pih has Pi usage stats; port only useful context/quota formatting helpers if needed; no Antigravity quota scraping. |
| `vendor/pulse-dashboard/capsule-skin.js` (498 lines), `telemetry-popover-layout.js` (115), `telemetry-speed-card.js` (178), `inline-fallback.js` (909), `sidecars/panel/**` (32 files) | Capsule/vial skin, telemetry popover layout, speed/cache/quota cards, loopback telemetry sidecar/daemon discovery. | **Adapt** (skin/layout CSS ideas); sidecar **Host-only / out of scope** | P3 usage popover layout/capsule styling if it maps to Pi stats; do **not** port sidecar daemon, loopback discovery, or Antigravity DB readers. |
| `crystal-prism-core.js` (1044 lines, 46 KB) | Cut-crystal WebGL/2D bar: 4 glint anchors, fallback palette/spectra (`cobalt/iris/amber/mono/...`), proximity wake, shader/2D fallback, mount/dispose; host composer geometry hooks. | **Adapt** (glint/proximity/mount reusable; strip host geometry hooks) | P3: material layer for effort slider / multi-task (orchestrator-style) control in `session/options/controls/**`; wire to Pih element geometry; reduced-motion = static final; 2D fallback. |
| `vendor/effort-slider/upstream-client.js` (2220 lines), `model-sync-helper.js` (721), `slider-coexist.js` (445), `effort-i18n.js` (155) | Antigravity model-menu effort slider: injects starfield track, detents/hysteresis, model menu sync, coexistence with host DOM. | **Adapt** (detent/hysteresis/starfield motion concepts); DOM injection **Host-only** | P3: apply interaction model to existing Pih `NativeChatEffortSlider.tsx` / `NativeChatEffortControl.tsx`; do not inject into Antigravity menus; keep Pi 7 levels + `Shift+Tab`/double-click cycle semantics. |
| `model-glyph-crystal.js` (201 lines, 11 KB) | Parses model labels/effort suffixes, renders brand SVG glyphs (Google/Gemini, Claude, GPT, DeepSeek, ZCode), syncs host model menu rows and orchestrator effort bar. | **Host-only / brand-restricted** | Do not port brand glyphs or host menu sync; Pih uses Pi provider/model labels and its own neutral icons. Keep only generic label-normalization ideas if needed. |
| `animated-icons.js` (481 lines, 28 KB) | Google-branded animated icon specs, host SVG replacement/targeting controller (`[data-testid]` maps). | **Host-only / brand-restricted** | Do not port host icon controller or Google/Gemini brand paths; Pih uses `lucide-react` + Pih motion primitives. |

### 3.3 Companions / mascots

| Prism file (path, size) | What it does | Reuse class | Pih target & adaptation |
| --- | --- | --- | --- |
| `dual-mascot-rig.js` (4494 lines, 230 KB) | Pixel companion rig: species palettes (`clawd/cat/dragon/whale/...`), parts/sprite atlas, pixel grammar, poses, props, habitat/lighting pools, mini sprites, draw layers, winter/hop helpers; embedded pixel art data/code. | **Adapt** (rig/renderers reusable with provenance; embedded art needs notice/trademark review) | P5: optional companions in new `components/companions/**` (or extend `components/pet/**`), default off, status-bar/overlay opt-in; port renderer/physics/rig subset; keep Prism attribution/modification headers; verify no third-party mascot/trademark issue (Prism credits Claude Clawd pixel grammar & Deepy whale inspiration). |
| `src/runtime/mascot-bond-core.js` (332), `mascot-bond-i18n.js` (351), `mascot-codex-ui.js` (688), `mascot-hop-transition.js` (539), `mascot-winter-decor.js` (135), `holiday-snow-enhancer.js` (774) | 18-interaction mascot bond/codex, hop transitions, winter/seasonal decor, holiday snow overlay on host composer. | **Adapt** (bond interactions/transitions reusable without host selectors; seasonal host overlay out) | P5 companions easter egg: optional bond interactions; skip Antigravity holiday snow overlay/host composer hooks unless a Pih-specific seasonal layer is desired later. |
| `vendor/clawd-mascot/octopath-stage-webgl.js`, `tavern-atlas-data.js` | WebGL pixel stage/atlas for mascots. | **Adapt** (heavy; optional) | Defer; only if companions get a dedicated stage; otherwise use simple DOM/canvas pet surface. |
| Pih existing `src/renderer/src/components/pet/**`, `components/status-bar/PetStatusSegment.tsx` | Pih already has sprite pets (`PetOverlay`, bundled/custom pets, status-bar pet segment, reduced-motion aware). | **Existing foundation** | Prefer extending Pih's pet foundation with Prism rig/habitat ideas rather than importing a second competing companion system; default off remains. |

### 3.4 Prism dock / settings patterns and optional modules

| Prism area | What it is | Reuse decision |
| --- | --- | --- |
| `vendor/prism-dock/**` (33 files, ~7.2k lines; `dock-tokens.css`, `dock-components.css`, `dock-layout.css`, `dock-swiss.css`, `dock-tab-appearance.js`, `dock-tab-system-about.js`, etc.) | Shadow DOM right-hand control center with Appearance/Workspace/System tabs, theme presets, motion/optics controls, about. | **Reference / tokens only.** Do not port the Shadow DOM dock or host bridges; reuse token ladder, control recipes, and theme/appearance grouping ideas inside Pih's React `components/settings/appearance/**` and `components/settings/pi-ecosystem/**` (P1/P5). |
| `vendor/periodic-picker/**` (periodic model picker 2D/3D) | 2D flat periodic model menu + optional 3D DLC. | **Optional/later.** Not required for the Phase 2 core; Pih already has `NativeChatModelCombobox`. Revisit only if an optical model picker is desired after core vial/effort/themes. |
| `vendor/omni-viewer/**` (10.4k lines) | Side-pane browser + loopback 206 streaming file viewer. | **Out of scope.** Pih already has browser/file preview/Monaco; avoid porting the loopback gateway/security surface. |
| `vendor/wallpaper/**` (16k+ lines), `vendor/thought-translator/**`, `vendor/prompt-enhancer/**`, `vendor/prompt-suggester/**`, `vendor/context-guard/**`, `vendor/context-menu/**`, `vendor/inline-diff/**`, `vendor/sidebar-studio/**`, `vendor/project-partitions/**`, `vendor/composer-drafts/**`, `vendor/side-panel-vtabs/**`, `vendor/custom-assets/**`, `vendor/side-stage/**`, `vendor/codex-flow/**`, `vendor/clawd-mascot/**` (stage) | Antigravity plugin channels for features that either overlap Pih (inline diff, sidebar, prompt assist, context menu) or are outside the owner's Prism list (wallpaper, thought translator, etc.). | **Out of scope for Phase 2** unless separately approved. Keep as reference/ideas only; do not vendor. |
| `assets/logo.svg`, `assets/screenshots/**`, `assets/brand-mark-svg.js` | Prism brand/screenshot assets. | **Do not ship as Pih brand.** Screenshots may be used as visual reference only. |
| `i18n-core.js`, `i18n-locales.js`, `vendor/host-i18n/**`, `vendor/*/i18n*` | Prism 11-locale system and host dictionaries. | **Skip**; Pih has its own i18n and copy owner (P0). |
| `inject.js` (1307), `ui-runtime.js` (2580), `remove.js` (460), `cdp.js`, `sidecars/daemon/**`, `src/cdp/**`, `src/daemon/**`, `src/channels/**`, `src/compiler/**`, `src/config/**`, `src/dlc/**`, `src/platform/**`, `src/security/**`, `src/utils/**`, `installer/**`, `scripts/**`, `tools/**`, `workbench/**`, `test/**` | Antigravity plugin runtime: CDP injection, channel compiler/LZSS bundles, daemon/sidecars, installers, DLC, test harness, host replica workbench. | **Do not port.** Different host architecture and attack surface; `workbench/**` only as visual reference. |

---

## 4. Integration map into Pih

Pih is a React 19 + Electron + Vite app; keep Prism pieces as pure visual/behavior adapters around Pih's existing components, not as injected DOM patches.

| Prism capability | Pih target files / surfaces | Integration approach | Packet |
| --- | --- | --- | --- |
| Four theme palettes + `--ag-prism-*` semantic contract + glass/light-edge/smoked recipes | `src/renderer/src/assets/main.css`, new `src/renderer/src/assets/themes/prism-themes.css`, `src/renderer/src/app-shell/appearance/**`, `src/renderer/src/components/settings/appearance/**` | P1 maps Prism palette values to Pih semantic tokens (L1) and material tokens (L2); theme selector adds Pih Monochrome (default) + Obsidian Dark, Warm Charcoal, Daylight Crystal, Warm Alabaster; attribute Prism in Appearance/About; no `data-ag-cs-*` host selectors or `!important` host blocks. | P1 |
| Spring engine/presets, tiers, stagger/indicator glide | `src/renderer/src/lib/motion/spring.ts` (new), `src/renderer/src/components/ui/motion/**`, `src/renderer/src/assets/main.css` (via P1 contract), `src/renderer/src/assets/text-shimmer.css` | Port spring presets/math + tier semantics; keep Pih `SlidingIndicator`, `Pressable`, `RollingCount`, `SpringCollapse`, `SelectionBar`; use CSS `linear()`/WAAPI; reduced motion always wins; no new dependency. | P2 |
| Ripple/aura engine, foreground optics, ambient scale | New `src/renderer/src/components/ambient/**`; mount from `app-shell/**` (P6) / chat backdrop (P4) | React host component with lazy engine; offscreen pause/`0fps` sleep, backing-store release; setting tiers (off/subtle/standard/ultra); default subtle; no host `.agy-*` selectors. | P2 (+ P4/P6 mount) |
| Stream choreography / 5-step ink fade | `src/renderer/src/components/native-chat/messages/**`, `conversation/**`, `viewport/**` | Use `CSS.highlights` progressive enhancement or equivalent on Pi streaming turns; no wrapper nodes; never animate whole transcript; reduced-motion fallback to instant text. | P4 |
| Smooth typing caret | `src/renderer/src/components/native-chat/composer/editor/**` | Pih controller/hook based on FastDOM measure/mutate split; device-pixel snapping; opt-in setting; disabled under reduced motion; IME/composition safe. | P3 |
| Context vial physics + capsule/popover styling | `src/renderer/src/components/native-chat/usage/**` (new `NativeChatContextVial` alongside/replacing ring visuals) | Feed from Pi session stats/context usage summary (real model window, no hardcoded 512K); keep accessible ring/percent fallback; hover/click popover; 2D fallback and dispose; no Antigravity telemetry bridge. | P3 |
| Effort slider / cut-crystal / starfield detents | `src/renderer/src/components/native-chat/session/options/controls/NativeChatEffortSlider.tsx`, `NativeChatEffortControl.tsx`, `NativeChatModelCombobox.tsx`, `session/options/**` | Adapt cut-crystal material/glints/proximity + detent hysteresis onto existing Pih slider; preserve Pi 7 thinking levels, keyboard cycle, width-stable labels; no host menu injection or model-label brand parsing. | P3 |
| Frosted/glass composer + light-edge rim | `src/renderer/src/components/native-chat/composer/**` | P3 composes P1 tokens + optional Prism rim canvas; blur only on composer/floating surfaces; fallback under reduce-effects; 320/390/720 responsive fixtures. | P3 |
| Pixel companions / mascots / habitat / bond | `src/renderer/src/components/pet/**` (extend), new `src/renderer/src/components/companions/**` if needed, `components/status-bar/**` | P5 adds default-off opt-in companion surface; port rig/habitat/bond subset; avoid second competing pet system; preserve Prism/third-party notices and do trademark/asset audit; respect reduced motion/click-through. | P5 |
| Prism dock tokens/control recipes/theme grouping | `src/renderer/src/components/settings/**`, `components/settings/appearance/**`, `components/settings/pi-ecosystem/**` | Reuse token ladder/segmented controls/theme preview ideas in Pih React Settings; do not port Shadow DOM dock/host bridges/wallpaper/system modules. | P1/P5 |
| Prism's four themes as selectable appearance presets | `settings/appearance/**`, `app-shell/appearance/**` | P1 adds theme picker entries + persistence; previews via fixtures; names + Prism attribution; auto light/dark follow; monochrome default. | P1 |
| Optional periodic model picker / omni viewer / wallpaper / thought translator / etc. | — | **Not in Phase 2.** Revisit only after core themes/vial/effort/motion/companions ship and owner approves scope; do not vendor host-only channels. | — |

---

## 5. Risks and legal notes

### 5.1 Host-specific injection code is not reusable

- Prism was built as an Antigravity plugin via CDP/local daemon injection, Shadow DOM/channel bundles, and host DOM mutation. Its selectors and contracts (`[data-testid="conversation-view"]`, `[data-testid="agent-input-box"]`, `.agy-home`, `data-ag-cs-*`, `__agPrism*`, CDP bindings, `inject.js`, `sidecars/daemon/**`) have no meaning in Pih's React renderer and would be brittle/unsafe here.
- Reuse only pure logic/physics/visual recipes and port them into React components/hooks with Pih-owned selectors. Do **not** import `inject.js`, `ui-runtime.js`, `remove.js`, `cdp.js`, channel compiler, daemon/sidecars, or host-compat code.
- Re-check the Prism source commit before porting each packet (the upstream repo is active; record the commit in the per-file header/manifest).

### 5.2 GPL / licensing

- **Combined work is GPL-3.0-only.** MIT Orca code is upward-compatible with GPL-3.0, but once Prism code is combined into Pih, the distributed Pih work must be GPL-3.0-only with complete corresponding source publicly available. Do not ship a closed-source or MIT-only labeled build containing Prism-derived code.
- Preserve **all** Prism `NOTICE`/`THIRD_PARTY_NOTICES` obligations: copyleft/source, attribution (`Obsidian Prism`, `RMvdesi`, source URL), modification marking, non-endorsement. Preserve Orca's MIT notice and existing bundled third-party notices.
- **Mobile later:** if the future Pih Mobile app reuses any Prism-derived code, that app distribution must also be GPL-3.0-only with corresponding source/notice availability; app-store GPL compliance/packaging needs a legal review before shipping. Even if mobile does not reuse Prism, the desktop combined work remains GPL-3.0-only.
- **Third-party vendor notices:** Prism's `NOTICE`/`THIRD_PARTY_NOTICES.md` list absorbed MIT projects and design inspiration (see §2.2); carry them into Pih's notices when their code/assets are reused. Audit each copied asset/sprite/atlas before shipping; the Prism repo contains no bundled fonts/audio in the inspected tree, but `dual-mascot-rig.js` embeds pixel art/code and `vendor/**` contains third-party-derived code. Keep provenance for each.
- **Trademark / non-endorsement:** Prism's `NOTICE` forbids using the name "Obsidian Prism" or "RMvdesi" to endorse/promote derived products or misrepresent modified versions as official releases. Pih may truthfully say its optical/theme/motion components are adapted from Obsidian Prism (GPL-3.0-only, RMvdesi), but must not call itself "Obsidian Prism" or an official release. Prism also includes a non-affiliation disclaimer for Google/Antigravity; keep equivalent disclaimer in notices. Do not port Google/Gemini/Anthropic/Claude brand artwork from Prism (`animated-icons.js`, `model-glyph-crystal.js`); use Pih/Pi/lucide icons.
- **Prism brand assets:** do not use Prism's `assets/logo.svg`/screenshots as Pih identity/marketing; use them only as visual reference.

### 5.3 Security, performance and quality

- **Security:** Prism's loopback streaming gateway, telemetry sidecars, CDP bindings and installer are outside scope; do not import that attack surface. Keep Pih's CSP/no-`innerHTML`/no-`eval` hygiene; prefer 2D fallbacks and no external runtime dependencies.
- **Performance:** Prism's `300Hz`/WebGL2/backdrop-filter effects are designed for Antigravity's host; Pih's Wave 4 rules apply (compositor-only, offscreen pause, reduced motion/transparency, no per-frame layout thrash, no universal `:is()`/`!important` host overrides). Tier ambient effects and verify with hidden CDP/fixtures; keep motion tokens/ratchets; no `framer-motion` or other new runtime dependency.
- **Host-test mismatch:** Prism's tests use a mini-DOM/host replica (`test/helpers/mini-dom.mjs`, many channel tests). Do not copy them verbatim; port only real invariants where silent regression is costly (spring math, vial fill physics, caret/geometry fallbacks) and verify visuals with Pih fixtures + hidden Electron CDP screenshots.

---

## 6. Implementation packets (disjoint ownership)

Same packet IDs as [PI_FIRST_DESIGN_LANGUAGE.md](./PI_FIRST_DESIGN_LANGUAGE.md) §6; one writer per path. P0–P2 are foundations; P3–P6 consume them; P7 is docs/QA.

| Packet | Owns (write scope) | Prism-specific work | Depends on |
| --- | --- | --- | --- |
| **P0 — Legal, attribution, brand copy & in-product identity** | `LICENSE`, `NOTICE` (new), `THIRD_PARTY_NOTICES.md`, `src/shared/legal/**` (new), `components/settings/about/**` (new), `components/sidebar/chrome/help-links.ts`, `config/scripts/design-qa/brand-leak-allowlist.json`, `src/renderer/src/i18n/brand-copy.test.ts`, `src/renderer/src/i18n/locales/**`, `en-runtime-required.json`, `src/cli/**`, `src/shared/cli/**`, `src/main/i18n/**`, `src/main/menu/**`, `src/main/tray/**`, `src/main/notifications/**`, `src/main/window/**` (copy/titles), `src/main/network/**` (copy), `src/renderer/src/main.tsx`, `popout.tsx`, `components/plugins/**` (copy), `package.json` (description/license), `resources/logo.svg`/`resources/build/icon*`/`resources/icon*`/`resources/tray/**` (brand art) | GPL-3.0-only `LICENSE`; full `NOTICE` (Prism clauses/attribution/non-endorsement/absorbed MIT); `THIRD_PARTY_NOTICES` update; About/legal UI + source links; README attribution text contract; allowlist policy (exact `Orca (MIT)` / narrow `src/shared/legal/**` only); legal invariant test (LICENSE/NOTICE/THIRD_PARTY_NOTICES/headers); copy/locale/CLI/menu/tray identity pass; Pih icons/metadata. **Must merge before any Prism-derived source.** | None |
| **P1 — Design tokens, themes & UI primitives** | `src/renderer/src/assets/main.css`, `src/renderer/src/assets/themes/**` (new), `src/renderer/src/components/ui/**` except `motion/**`, `src/renderer/src/app-shell/appearance/**`, `src/renderer/src/components/settings/appearance/**` | Port four Prism palettes + L1/L2 tokens into Pih naming, glass/light-edge/smoked/cut-crystal CSS recipes, Pih Monochrome default + 4 optional themes, theme selector/preview, reduced-transparency fallback; per-file Prism modification headers. | P0 |
| **P2 — Motion, ripple & ambient primitives** | `src/renderer/src/components/ui/motion/**`, `src/renderer/src/lib/motion/**` (new), `src/renderer/src/assets/text-shimmer.css`, `src/renderer/src/components/ambient/**` (new) | Port spring presets/math/tiers, ripple/aura engine + host, stream fade helpers, smooth-caret controller as pure Pih modules; offscreen/sleep/reduced-motion; fixture/tests for primitives only where invariant-worthy; modification headers. | P1 token contract |
| **P3 — Composer optical surfaces** | `components/native-chat/composer/**`, `components/native-chat/usage/**`, `components/native-chat/session/options/**` | Context vial (actual Pi context fill + accessible fallback), effort slider/cut-crystal, model picker material, frosted composer/rim, smooth-caret hook, structured shell command cards + Open/Switch-terminal actions; modification headers. | P1, P2 |
| **P4 — Chat stream, artifacts & session tree** | `components/native-chat/**` except `composer/**`, `usage/**`, `session/options/**`; `components/right-sidebar/session-tree/**`; `components/artifacts/**`; `components/editor/diff/**`; `components/diff-comments/**` | Stream ink fade/thinking state, timeline shell cards (using P3 shared card component), Pi status copy, session tree/artifacts/diff material and polish; no host selectors; modification headers. | P1, P2, P3 interface |
| **P5 — Secondary layer, settings & companions** | `components/settings/**` except `appearance/**`, `about/**`; `components/bots/**`; `components/orchestration/**`; `components/automations/**`; `components/activity/**`; `components/skills/**`; `components/pet/**`; new `components/companions/**` if added; `components/status-bar/**`; `components/right-sidebar/**` except `session-tree/**` | Reframe assistants/orchestration/automations as Pi secondary layer; optional default-off companions/mascots adapted from Prism rig (asset/provenance audit); secondary surface material/motion; Pi Ecosystem settings; Prism theme attribution/legal note. | P1, P2 |
| **P6 — Shell hierarchy, terminal policy, onboarding & palette** | `src/renderer/src/app-shell/**` except `appearance/**`; `components/sidebar/**` (incl. `chrome/HelpMenuItems.tsx`; excl. `help-links.ts`); `components/tab-bar/**`; `components/tab-group/**`; `components/app-rail/**`; `components/onboarding/**`; `components/terminal-pane/**`; `components/terminal/**`; `components/standalone-terminal/**`; `components/floating-terminal/**`; `components/worktree-jump/**` | Pi-first landing/tab ordering, on-demand terminal entries (Open/Switch), remove terminal-first onboarding, command palette Pi-first ordering, ambient mount point, sidebar assistants/projects hierarchy; keep terminal features. | P1, P2, P3 shell-card contract |
| **P7 — Docs, screenshots & release verification** | `README.md`, `docs/readme/**`, `docs/assets/**`, `docs/STYLEGUIDE.md`, `docs/styleguide/**`, `docs/site/**`, `config/scripts/design-qa/baselines.json` (integration only) | Pih README/docs/site; attribution/legal section; regenerate seeded screenshots/social assets; styleguide Prism layer/motion section; final QA artifacts. | P0–P6 |
| **P8 — Pih Mobile (deferred)** | `mobile/**` | Future separate app; if it reuses Prism code, GPL-3.0-only source/notices + store review; keep mobile en.json brand check green until then. | After desktop + legal |

Dependency order: **P0 → P1 → P2 → (P3, P4, P5, P6) → P7**; P1 and P2 can overlap only after P1's token contract is frozen; P7 screenshots wait for P1/P6 (and whichever visual packets are in the release). Packets must not import Prism host code or create duplicate shared primitives; cross-packet contracts (shell card, token names, locale keys) are frozen at kickoff.

---

## 7. Verification steps

### 7.1 License / provenance checks

- `head -20 LICENSE` shows GNU GPL v3 text; `package.json`/docs legal statements say `GPL-3.0-only`, not MIT-only.
- `rg -n "Obsidian Prism|RMvdesi|obsidian-prism|GPL-3.0-only|modification|non-endorsement" LICENSE NOTICE THIRD_PARTY_NOTICES.md README.md` confirms required attribution/notice clauses are present.
- `rg -n "Orca \\(MIT\\)|stablyai/orca|Lovecast" LICENSE NOTICE THIRD_PARTY_NOTICES.md README.md src/shared/legal` confirms Orca MIT notice preserved and not removed.
- `rg -n "0DNANCY|ATtacK030130|LLYSH-HANNARI|yiheng8023|Nwflower|Microqian2th|mobius|claudenoshujin|wp3171216237" THIRD_PARTY_NOTICES.md NOTICE` confirms Prism absorbed/documented upstream notices preserved where reused.
- For every ported directory/file, verify the GPL header + modification date (`rg -L "Ported from Obsidian Prism" <ported paths>` returns no unheadered derived files; check the origin manifest covers assets/JSON too).
- Run the P0 legal invariant test (real files, no mocks): GPL license text present, `NOTICE` clauses present, `THIRD_PARTY_NOTICES` entries present, `LICENSE`/notices included in packaged artifacts check.
- `node config/scripts/design-qa/brand-leak-scan.mjs` exits 0 (0 findings; any new allowlist entry is narrow and explained); `pnpm test src/renderer/src/i18n/brand-copy.test.ts --maxWorkers=2` passes.
- Ensure no Prism host-injection code was vendored: `rg -n "__agPrism|data-ag-cs|agy-home|agent-input-box|MutationObserver|remote-debugging-port" src/renderer/src src/shared` shows no new host code (Pih's own existing code excluded as applicable).
- Confirm public source availability + release notices (release checklist; packaged app includes `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, About legal links work offline).

### 7.2 Visual / A-B checks

- `pnpm fixtures:shot 'ui/*' 'ui/motion*' 'native-chat/composer/*' 'native-chat/queue/*' 'settings/navigation/*' 'settings/appearance/*' 'settings/pi-ecosystem/*' 'bots/*' --theme both --scale 2` (adjust ids to existing fixtures) with 0 console errors; inspect light/dark and reduced-motion.
- Hidden Electron CDP matrix: `ORCA_BACKGROUND_LAUNCH=1 node config/scripts/design-qa/run-acceptance.mjs --out /tmp/pih-design-qa/prism --skip-scans` (or `cdp-hidden-screenshots.mjs`) at fixed 1440×900; verify `pi-chat`, `workspace-shell`, `home-shell`, `session-tree`, `settings-appearance`, `settings-pi-ecosystem`, `command-palette`, `bots` shots; reduced-motion pass matches final states. Never show/focus windows.
- A/B toggles: Pih Monochrome vs Obsidian Dark / Warm Charcoal / Daylight Crystal / Warm Alabaster; motion tiers `off/subtle/standard/ultra`; ambient/ripple on/off; smooth caret on/off; companions default-off vs enabled; confirm disabling any new effect returns to the pre-Prism baseline appearance.
- Compare representative screenshots of Prism's four palettes/optics/companions (from `/tmp/obsidian-prism/assets/screenshots/*` / README reference only, not shipped) with Pih renders; record differences/adaptations in QA notes.
- Accessibility: contrast/focus/readability in all four themes + monochrome, keyboard-only composer/effort/model/palette/terminal switch, reduced motion/transparency, no tiny/unreadable labels.

### 7.3 Tests / builds / performance

- During iteration: targeted `pnpm exec oxfmt --write <files>`, `pnpm exec oxlint <files>`, `pnpm test <affected tests> --maxWorkers=2`, `pnpm tc:web`, `pnpm tc:node`, `pnpm tc:cli`.
- Integration gate once: `pnpm check:changed` (never `--no-verify`), `pnpm build:electron-vite`, `pnpm test src/main/isolation/pih-isolation.test.ts --maxWorkers=2`, plus affected fixture/CDP runs.
- Static QA: `node config/scripts/design-qa/token-palette-scan.mjs` no regression; `node config/scripts/design-qa/motion-reduce-scan.mjs` no increase; baselines updated only by P7 after reviewed reductions; no raw hex/shadow leakage into consumer packets (P1 tokens owner).
- Performance: hidden/offscreen pause verified; canvas/WebGL backing stores released; no per-frame layout thrash; ambient/companions default tiers do not regress idle CPU/GPU; no new runtime dependency (`package.json`/`pnpm-lock.yaml` unchanged for Prism port).
- Functional regression: Pi composer/options/usage/context, shell cards, terminal on-demand, Bots/Workers/approvals, automation runs, session tree, diff/artifacts, command palette, remote/SSH, mobile pairing unaffected.

### 7.4 Sign-off checklist

- [ ] P0 legal/provenance complete and reviewed before Prism code merges.
- [ ] No host-injection code or Prism brand assets vendored; only adapted pure pieces.
- [ ] Themes/vial/effort/motion/stream/caret/companions implemented per integration map, default-off or tiered where required.
- [ ] License/notice/header/allowlist checks pass; brand scans 0; brand-copy test green.
- [ ] Visual/A-B/perf/accessibility evidence attached; no regressions in existing Pih features.
- [ ] README/docs/About attribution complete and accurate.

---

## 8. Open questions for owner review

1. **Default theme**: Pih Monochrome default with the four Prism themes optional (proposed), or Obsidian Dark default?
2. **Theme naming**: use Prism's descriptive names (`Obsidian Dark`, `Warm Charcoal`, `Daylight Crystal`, `Warm Alabaster`) verbatim with attribution (proposed), or rename to neutral Pih names?
3. **Companions/mascots**: port Prism's existing species/pixel art (requires asset/third-party/trademark audit), or keep Pih's existing `pet` foundation and use Prism's rig/habitat only as behavior/renderer inspiration with Pih-original art?
4. **Scope of Prism extras**: confirm Phase 2 excludes wallpaper studio, thought translator, Omni viewer/loopback gateway, periodic 3D picker, prompt enhancer/suggester, context guard, custom CSS/fonts, side stage, codex flow, dock/wallpaper modules — revisit later only on explicit approval.
5. **Modification marking format**: is the proposed `Ported from Obsidian Prism … Modified for Pih on YYYY-MM-DD` header + origin manifest sufficient for GPL §5(a)/Prism NOTICE? Confirm date format and whether a `docs/PRISM_ORIGIN.md` manifest is acceptable alongside per-file headers.
6. **Mobile GPL**: confirm future Pih Mobile (if it reuses Prism-derived code) will be GPL-3.0-only with public source and store-compliance legal review before release.
7. **Legal review**: schedule a legal review of the combined GPL-3.0-only distribution and notices before the first Prism-containing public release.
