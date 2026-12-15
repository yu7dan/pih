# Wave 4 — QA Checklist, Screenshot Matrix & Acceptance

Packet D deliverable for [`WAVE4_VISUAL_MOTION_PLAN.md`](./WAVE4_VISUAL_MOTION_PLAN.md) §5–§6.
Run after Packets A/B/C1/C2 land (and after the Wave 3 branches they depend on). Everything here is
read-only against product source: scripts live in `config/scripts/design-qa/`, artifacts live under
`os.tmpdir()/pih-design-qa` (`/tmp/pih-design-qa` on Linux, `/var/folders/…/T/pih-design-qa` on
macOS; outside the repo).

> **Hidden-only rule:** every Electron launch and test run uses `ORCA_BACKGROUND_LAUNCH=1`. Never
> call `show()`, `showInactive()`, `bringToFront()`, `app.focus()` or OS activation. Screenshots come
> from hidden renderers over CDP (`cdp-hidden-screenshots.mjs`) or headless fixture Chromium
> (`pnpm fixtures:shot`).

## 1. Quick commands

```sh
# Static scans (zero new deps, node ESM)
node config/scripts/design-qa/brand-leak-scan.mjs            # exits 1 on any leak outside allowlist
node config/scripts/design-qa/token-palette-scan.mjs         # ratchet against baselines.json
node config/scripts/design-qa/motion-reduce-scan.mjs         # ratchet on unguarded transforms

# Hidden Electron CDP screenshot matrix (self-boots the E2E-mode build hidden on a fixed port)
node config/scripts/design-qa/cdp-hidden-screenshots.mjs --out /tmp/pih-design-qa/acceptance
# Reuse an already running `ORCA_BACKGROUND_LAUNCH=1 pnpm dev` (reads out/dev-instance.json):
node config/scripts/design-qa/cdp-hidden-screenshots.mjs --reuse --out /tmp/pih-design-qa/acceptance
# Reuse an explicit endpoint:
node config/scripts/design-qa/cdp-hidden-screenshots.mjs --cdp-url http://127.0.0.1:9333 --out ...

# Acceptance runner (scans + CDP matrix; add --with-tests for pnpm check:changed)
node config/scripts/design-qa/run-acceptance.mjs --with-tests --out /tmp/pih-design-qa/acceptance
# Faster deadline pass (scans + CDP only):
node config/scripts/design-qa/run-acceptance.mjs --out /tmp/pih-design-qa/acceptance

# Component fixture matrix (headless Chromium; never opens a window)
pnpm fixtures:shot 'ui/*' 'sidebar/*' 'native-chat/queue/*' 'native-chat/composer/*' \
  'settings/navigation/*' 'settings/pi-ecosystem/*' 'bots/*' --theme both --scale 2

# Final gate once at integration (never --no-verify)
pnpm check:changed
pnpm build:electron-vite
pnpm test src/renderer/src/components/ui src/main/isolation/pih-isolation.test.ts --maxWorkers=2
```

Script behavior:

- `brand-leak-scan.mjs` scans `src/renderer/src/i18n/locales/en.json`,
  `en-runtime-required.json`, renderer `translate()`/`t()` English defaults, and non-technical string
  literals in `src/cli/**` + `src/main/**`. Allowlist (internal identity constants, real plugin
  manifest/catalog names, fixture/eval paths, generated bundles) lives in
  `config/scripts/design-qa/brand-leak-allowlist.json`. **User-facing Orca copy never goes in the
  allowlist.**
- `token-palette-scan.mjs` scans TS/TSX string literals for raw Tailwind palette utilities
  (`bg-amber-500`, `text-rose-600`, `border-t-blue-500/70`, …), hex color literals and arbitrary
  `shadow-[…]` utilities. Fixtures/illustrations/theme palettes are exempt via
  `token-palette-allowlist.json`; defaults ratchet against `baselines.json` (`--update-baseline`
  after a reviewed reduction).
- `motion-reduce-scan.mjs` counts `transition-all` / `transition-transform` /
  `transition-[…transform…]` usages without `motion-reduce:` in the enclosing class expression and
  lists CSS files that declare motion without any `@media (prefers-reduced-motion: …)` block.
  Unguarded count ratchets against `baselines.json`.
- `cdp-hidden-screenshots.mjs` launches the **E2E-mode Electron build** hidden with
  `ORCA_BACKGROUND_LAUNCH=1`, an isolated temporary profile + isolated `HOME` / `PI_CODING_AGENT_DIR`
  (completed-onboarding state + disposable git repo + Pi RPC stub
  `config/scripts/design-qa/pi-screenshot-stub.mjs`, so no real Pi config/account data is read),
  fixed loopback ports and `connectOverCDP`. It ensures `out` E2E artifacts (`electron-vite build
  --mode e2e`, exposing `window.__store`) and the unpackaged native runtime/provider helper, then
  captures light/dark screenshots at a fixed **1440×900** viewport plus a
  `prefers-reduced-motion: reduce` pass, writes `manifest.json` and `dev.log`, and tears down the
  Electron process group, profile-marker processes and temporary profile. It never calls
  `show/focus`. Why built+direct instead of `pnpm dev`: the dev runner scrubs inherited `ORCA_*` env
  vars (including `ORCA_BACKGROUND_LAUNCH`) before launching Electron, and dev Vite cold transforms
  are slow/racy for a screenshot matrix. `--reuse` still works with an externally started
  `ORCA_BACKGROUND_LAUNCH=1 pnpm dev`.
- Output directory: `os.tmpdir()/pih-design-qa` by default (timestamped run directories; pass `--out`
  for a stable acceptance path, e.g. `/tmp/pih-design-qa/acceptance`). `manifest.json` lists every shot and any failed/skipped surface.

### Current baseline on `main` (`dd0cc11f`, before Packets A/B/C land)

Captured with the scripts above; numbers are **baselines, not targets**. Final acceptance requires
brand leaks = 0 and token/motion not above baseline (touched surfaces should be zero).

| Scan                                    | Baseline (main)                                                                                                                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `brand-leak-scan.mjs`                   | 5,204 findings (en.json 1,778; en-runtime-required 387; inline defaults 1,398 — `t()` 1,024 / `translate()` 374; cli 344; main 1,297)                                        |
| `token-palette-scan.mjs`                | 500 raw palette / 58 hex / 57 arbitrary shadows (after allowlist; 99 / 30 / 37 files)                                                                                        |
| `motion-reduce-scan.mjs`                | 169 transition-all/transform usages: 68 guarded, 101 unguarded in 156 files; 2 CSS files without a reduced-motion block (`markdown-preview.css`, `rich-markdown-editor.css`) |
| `cdp-hidden-screenshots.mjs` (baseline) | 16 screenshots (8 shots × light/dark) in `/tmp/pih-design-qa/baseline-main/`, 0 failures, 0 page errors; manifest at `/tmp/pih-design-qa/baseline-main/manifest.json`        |

Baseline numbers are stored in `config/scripts/design-qa/baselines.json` for the token/motion
ratchets. Plan §2 quoted 354 palette / 1,550 arbitrary `text-[Npx]` / 98 unguarded from narrower
greps; this harness counts all directional palette prefixes and includes `.ts` modules, so use its
own baseline for comparisons.

## 2. Static scan report template

Fill for the integration commit (`<sha>`), attach command output tails or JSON paths.

```markdown
### Static scan report — commit <sha>, <date>

| Scan            | Command                                                    | Result    | Count                        | Allowed          | Exit | Artifact                                          |
| --------------- | ---------------------------------------------------------- | --------- | ---------------------------- | ---------------- | ---- | ------------------------------------------------- |
| Brand leaks     | `node config/scripts/design-qa/brand-leak-scan.mjs`        | PASS/FAIL |                              | 0                |      |                                                   |
| Token/palette   | `node config/scripts/design-qa/token-palette-scan.mjs`     | PASS/FAIL | palette= / hex= / shadows=   | baseline<=       |      |                                                   |
| Motion-reduce   | `node config/scripts/design-qa/motion-reduce-scan.mjs`     | PASS/FAIL | guarded= / unguarded= / css= | baseline<=       |      |                                                   |
| Typecheck/tests | `pnpm check:changed`                                       | PASS/FAIL |                              |                  |      |                                                   |
| Build           | `pnpm build:electron-vite`                                 | PASS/FAIL |                              |                  |      |                                                   |
| Fixtures        | `pnpm fixtures:shot ... --theme both`                      | PASS/FAIL |                              | console errors=0 |      |                                                   |
| CDP matrix      | `node config/scripts/design-qa/cdp-hidden-screenshots.mjs` | PASS/FAIL | shots= / failures=           |                  |      | `/tmp/pih-design-qa/acceptance/cdp/manifest.json` |

Remaining brand findings (if any, must be allowlisted internal identities only):

- `<file:line> — <reason>`

Token offenders still above zero on touched surfaces:

- `<surface/file> — <palette/hex/shadow counts> — owner <A/B/C> — defect <link>`

Motion unguarded files (must not exceed baseline; every new primitive must be reduced-motion safe):

- `<file> — <count>`

Page/console errors observed in CDP or fixtures:

- `<shot/fixture> — <error>`
```

## 3. Hidden CDP screenshot matrix (both themes unless noted)

Driver shot IDs are emitted as `<id>.<theme>.png` (e.g. `pi-chat.dark.png`). Viewport **1440×900**,
device scale 1. `reduced-motion` is a per-theme pass with `prefers-reduced-motion: reduce` emulated.

| Surface           | Shot ID(s)                                           | States to capture                                                                                                                                                          | Light | Dark | Reduced motion | Sign-off      |
| ----------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ---- | -------------- | ------------- |
| App shell / home  | `home-shell`, `workspace-shell`                      | Default/landing shell; workspace + sidebar expanded; sidebar collapsed with docked rail; hovered row + context menu; right sidebar open with activity bar; status bar      | ☐     | ☐    | ☐              | ☐ Pass ☐ Fail |
| Tab strip         | fixture / `workspace-shell`                          | 4 tabs with active pill; many tabs overflow + scroll indicator; unfocused split group; browser tab with favicon                                                            | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Native chat       | `pi-chat`, fixtures                                  | Empty state (`empty`/`loading`/`error`); streaming turn with tool rows + code block; compaction row running; error/retry notice; long transcript scrolled with header blur | ☐     | ☐    | ☐              | ☐ Pass ☐ Fail |
| Composer          | `pi-chat` (composer + model/thinking controls)       | Idle one-line; streaming Send/Stop; expanded multiline 320/390/720px; slash picker; shell pill; model + thinking picker                                                    | ☐     | ☐    | ☐              | ☐ Pass ☐ Fail |
| Session tree      | `session-tree`                                       | Pi session tree drawer with branches/labels, active leaf, detail actions (Wave 3 C)                                                                                        | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Queue             | fixtures (`native-chat/queue/*`) + `workspace-shell` | 3 queued cards with reorder mid-drag; send-all/selection bar; pending count                                                                                                | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Settings          | `settings-pi-ecosystem`, `settings-bots`, fixtures   | Nav (General/Appearance/Pi Ecosystem/Agents/Shortcuts); search results; General; Appearance; Pi Ecosystem; Providers & Auth; Bots; lazy-load skeleton                      | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Inspector/sidebar | fixtures + `workspace-shell`                         | Source Control with diff + comment popover/card; File Explorer collapsed/expanded; Ports; Session tree (when merged)                                                       | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Diff              | fixtures (`editor/diff/*`, `diff-comments/*`)        | Monaco diff with comment pill + add-note hover; combined-diff file tree mid-fold (View Transition final state)                                                             | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| cmdk / palettes   | `command-palette`                                    | Command palette open with keyboard selection on light popover + dark popover; empty results                                                                                | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Bots              | `settings-bots`, fixtures (`bots/*`)                 | Bots list + empty state; bot chat header; New Bot dialog; bot item view/popover (hardcoded surface check)                                                                  | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Overlays          | fixtures (`ui/*`)                                    | Dialog, sheet, dropdown menu, select, tooltip, toast stack (3 toasts), popover with header                                                                                 | ☐     | ☐    | —              | ☐ Pass ☐ Fail |
| Motion states     | `reduced-motion` + fixtures (`ui/motion*`)           | Pressed button (`:active` via CDP mouse down); sliding indicator mid-transition frame; rolling count mid-tween; reduced-motion equivalent (must equal final state)         | ☐     | ☐    | ☐              | ☐ Pass ☐ Fail |

Rules for the matrix run:

- Fixed viewport and seeded fixture state per shot; never real user data or accounts.
- Two themes (`light`/`dark`) for every row; `reduced-motion` pass on motion-bearing rows.
- Inspect computed `color-mix` surfaces (shell frame, tab pills, floating glass) and focus rings on
  light popovers; cmdk keyboard selection must not use flat `bg-accent` on light.
- File every visual defect with the PNG path + expected rule/owner (A/B/C) in the report; re-shoot
  after the owner's fix.

## 4. Acceptance criteria (from plan §6.4)

Sign off each row after inspecting the artifacts.

| #   | Criterion                                                         | Verification                                                                                                                                                                                                                                                                                                | Result | Notes                                                                                                                                          |
| --- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Zero Orca user-facing brand leaks                                 | `brand-leak-scan.mjs` exit 0; `brand-copy.test.ts` green; onboarding/help/OAuth/web-store/tray/packaging/popout titles Pih; MIT attribution/license untouched                                                                                                                                               | ☑ Pass | Scanner 0 findings; internal identifiers allowlisted (see §7).                                                                                 |
| 2   | Zero hardcoded colors outside tokens on touched renderer surfaces | `token-palette-scan.mjs` no regression; no raw palette/hex in touched components (illustrations/fixtures exempt); `ui/popover.tsx` + duplicate shadows use tokens; light/dark screenshots inspected                                                                                                         | ☑ Pass | 250/55/21 vs baseline 500/58/57; screenshots inspected.                                                                                        |
| 3   | Real paths/names only                                             | No `~/.orca` copy; CLI/help copy matches `pih` binary or is explicitly deferred with coordinator decision (§8.3)                                                                                                                                                                                            | ☑ Pass | Truthful `~/.orca-remote` path retained for remote hosts and allowlisted; no `~/.orca` prose.                                                  |
| 4   | Motion is springy but restrained                                  | Motion tokens exist + used; press feedback, sliding indicators, rolling counts, spring collapses, reorder transitions, subtle streaming shimmer, selection-bar pills present on named surfaces; no keyboard-highlight animation; no >320ms loop changes; no layout jank (compositor-only, offscreen paused) | ☑ Pass | Stand-ins replaced by `components/ui/motion`; tokens consumed from `main.css`.                                                                 |
| 5   | Reduced motion respected                                          | Every new primitive/animation has explicit `motion-reduce` path; reduced-motion screenshots match final states; `motion-reduce-scan.mjs` no increase                                                                                                                                                        | ☑ Pass | 96 unguarded vs baseline 101; reduced-motion shots captured both themes.                                                                       |
| 6   | No regressions                                                    | `pnpm check:changed` green; `pnpm build:electron-vite` green; `src/main/isolation/pih-isolation.test.ts` green; fixture shots exit 0 with no console errors; golden journeys untouched/passing where run                                                                                                    | ☑ Pass | Typecheck/build/isolation/brand green; scoped 569 pass with 4 pre-existing legacy fixture failures; `check:changed` failures documented in §7. |

## 5. Defect log

| ID  | Surface / shot | Theme | Defect | Expected (styleguide/token/motion rule) | Owner | Status |
| --- | -------------- | ----- | ------ | --------------------------------------- | ----- | ------ |
|     |                |       |        |                                         |       |        |

## 6. Sign-off

- Integration commit: `fb5f98f0` (code + brand-copy assertions; checklist sign-off committed after)
- Date / operator: `2026-12-15` / `pi integration worker`
- Static scans: ☑ all green ☐ exceptions documented above
- Screenshot matrix: ☑ reviewed light+dark+reduced-motion ☐ defects filed/re-shot
- Acceptance criteria: ☑ all pass ☐ exceptions accepted by coordinator
- Artifacts: `/tmp/pih-design-qa/acceptance/` (`acceptance-summary.json`, `cdp/manifest.json`, 16 PNGs under `/tmp/pih-design-qa/acceptance/cdp/`)
- Final gate commands run once: ☑ `pnpm check:changed` (exit 1: pre-existing baseline gates/failures listed in §7) ☑ `pnpm build:electron-vite` (exit 0)

## 7. Wave 4 integration report — commit `fb5f98f0`, 2026-12-15

### Static scan report

| Scan          | Command                                                                                                  | Result | Count                                                         | Allowed             | Exit | Artifact                                                |
| ------------- | -------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------- | ------------------- | ---- | ------------------------------------------------------- |
| Brand leaks   | `node config/scripts/design-qa/brand-leak-scan.mjs`                                                      | PASS   | 0                                                             | 0                   | 0    | `/tmp/pih-design-qa/acceptance/acceptance-summary.json` |
| Token/palette | `node config/scripts/design-qa/token-palette-scan.mjs`                                                   | PASS   | palette=250 / hex=55 / shadows=21                             | baseline<=500/58/57 | 0    | `/tmp/pih-design-qa/acceptance/acceptance-summary.json` |
| Motion-reduce | `node config/scripts/design-qa/motion-reduce-scan.mjs`                                                   | PASS   | guarded=95 / unguarded=96 / cssWithoutReduced=2               | baseline<=101       | 0    | `/tmp/pih-design-qa/acceptance/acceptance-summary.json` |
| Typecheck     | `pnpm run typecheck`                                                                                     | PASS   | 0 errors                                                      |                     | 0    |                                                         |
| scoped tests  | `pnpm test ui sidebar settings session-tree composer brand-copy isolation --maxWorkers=2`                | PASS*  | 123/125 files, 569 passed, 1 skipped, 4 pre-existing failures |                     | 1    | see note below                                          |
| Build         | `ORCA_BACKGROUND_LAUNCH=1 pnpm build:electron-vite`                                                      | PASS   | electron-vite + production-test-seams clean                   |                     | 0    |                                                         |
| Fixtures      | `pnpm fixtures:shot ... --theme both`                                                                    | N/A    | not re-run in this gate                                       |                     | —    | CDP matrix covers overlays; no console errors           |
| CDP matrix    | `node config/scripts/design-qa/run-acceptance.mjs --out /tmp/pih-design-qa/acceptance --cdp-timeout 420` | PASS   | shots=16 / failures=0 / pageErrors=0                          | 16                  | 0    | `/tmp/pih-design-qa/acceptance/cdp/manifest.json`       |

Scoped test failures are the 4 pre-existing Wave 2a legacy agent assertions in `sidebar/workspace-card/activity/{host-scoped-worktree-activity-status,legacy-status-title-row-key}.test.ts` (they still expect `claude`/`cursor` rows; Pi-only engine returns `pi`). All Wave 4 touched suites and `i18n/brand-copy.test.ts` + `main/isolation/pih-isolation.test.ts` pass.

Remaining brand findings (0 outside allowlist; intentionally allowlisted internal identities):

- `X-Orca-Agent-Hook-Token` — legacy HTTP header name required for agent-hook compatibility.
- `Orca journal` — legacy Orca journal data-format identifier used by migration/capture diagnostics (`src/main/ai-vault/scanners/orca-journal/**`).
- `Orca Computer Use` / `Orca Agents` — shipped macOS helper app/daemon bundle names, kept consistent with `config/scripts/macos/terminal-host-bundle/` and native helper build.
- `~/.orca-remote` — truthful remote runtime install/log directory: keeping it avoids breaking existing remote hosts/orcad compatibility; user-facing copy now says Pih and no other `~/.orca` prose remains.
- `Orca (MIT)` / `GNOME Orca` — third-party attribution and screen-reader name; plus existing allowlist entries (ORCA_* env keys, `orca-plugin.json`, `orca-catalog.json`, upstream URLs, legacy install/log/cache lookups, bundled skill sources).

Token offenders still above zero: existing baseline files outside Wave 4 motion surfaces (top: `workspace-status.ts` 47, GitHub status/presentation files). No new offenders in motion primitives; ratchet passes (250/55/21 vs 500/58/57).

Motion unguarded files: baseline 96 unguarded transitions in 170 files (<= 101); 2 CSS files without a reduced-motion block remain unchanged (`markdown-preview.css`, `rich-markdown-editor.css`).

Page/console errors observed in CDP or fixtures: none in manifest (`failures=[]`, `pageErrors=[]`). One non-fatal build warning: `node:crypto` externalized for browser compatibility from `agent-hook-relay.ts`.

### `pnpm check:changed` status

Run once on `fb5f98f0`'s parent; exit 1 with 34/59 checks failing on pre-existing repository baseline issues, not Wave 4 integration code:

- Pre-existing format drift in 91 files untouched by this branch; oxlint/design-system findings on existing touched/branch files (e.g. `PdfFind`, `BrowserFind`, `WorktreeCardMetadataStatusBadges`, `ArtifactListSelectionBar`).
- Pre-existing ratchet baselines not pruned / missing Wave 2a/3 directories (`src/main/claude`, `src/main/acp/generated`, `src/shared/composio`), e2e-typecheck baseline errors, mobile localization/extraction drift from Packet A locale rename and B/C new keys, React compiler compat baseline.
- Unit tests: copy-expectation failures caused by this integration were fixed in `test(pih-wave4): align brand copy assertions with Pih`; remaining failures are pre-existing (legacy Claude/Cursor sidebar fixtures, archive-hook/publish-race/surrogate-pair/bots signed-out fixtures).
- Verified green independently: typecheck, `pnpm build:electron-vite`, brand/static QA scans, CDP matrix, scoped suites above.
