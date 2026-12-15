# Pih Brand Map — Touchpoints, Voice, Attribution & Leak Governance

Status: Phase 1 decision/planning document for owner review (baseline `main` at `deff66c3`, Waves 1–4 complete). Docs only; no source, license, or vendoring changes in this phase.

Companion docs: [PI_FIRST_DESIGN_LANGUAGE.md](./PI_FIRST_DESIGN_LANGUAGE.md) (information architecture, terminology, visual/motion direction) and [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md) (GPL-3.0 compliance, Obsidian Prism inventory and integration map).

---

## 1. Owner decisions (final, non-negotiable)

| Decision | Final direction |
| --- | --- |
| Product name | **Pih** (`pih` in identifiers/CLI/package names). Never position it as a fork or skin of Orca. |
| Positioning / tagline | **「Pi 的原生桌面端」** / **Pi's native desktop**. The full feature set is supporting evidence, not the headline. |
| Feature scope | Keep **all** existing features: Bots, Items, Automations, Orchestration / multi-Worker, Worktrees / multi-tab splits, Native Chat, PTY, Monaco, `@pierre/diffs`, Source Control / Files, Settings, command palette (cmdk), Pi Ecosystem / Providers, and mobile. |
| Design-language shift | Orca's **orchestration-first** hierarchy becomes **Pi single-agent-first**. Primary surface = one main Pi conversation + artifacts (files/diff/preview/result). Bots, Items, Automations, Orchestration, Workers, worktrees, and mobile remain as a secondary, expandable layer — never the visual protagonist. Bots are reframed as **Pi companions / assistants / automations**, not a multi-agent fleet. Keep Orca's mature layout/architecture foundations where useful. |
| Terminal policy | Desktop-first. Remove terminal as a primary/first-class entry, tab, or default view. Shell execution is presented as desktop-native **structured command cards** (command / output / exit code / duration / expandable log) powered by Pi RPC bash / internal PTY. A real terminal stays available **on demand** through an explicit action (e.g. **Open in terminal / Switch to terminal**), documented and kept out of primary onboarding. Bots/Workers/PTY-dependent features keep working through the internal PTY. |
| Obsidian Prism | Owner decided to **directly reuse its code**, licensed `GPL-3.0-only`. Pih as a combined distribution must be licensed **GPL-3.0-only**. MIT Orca code is GPL-compatible, but the combined Pih work becomes GPL-3.0-only. Preserve the GPL-3.0 `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES`, attribution, and per-file modification notices. The repo stays public so source availability is satisfied. |
| Prism scope | **「全要」** — take optical details (512K context vial, effort slider / cut-crystal, frosted/glass layers, light-edge textures), all four themes (Obsidian Dark, Warm Charcoal, Daylight Crystal, Warm Alabaster; adapted/optional), damped-spring motion engine / ripple / stream choreography / smooth caret, pixel companions / mascots (default-off optional easter egg), etc. Preserve Pih's monochrome foundations where appropriate while integrating Prism's richer skin/material system as themes/layers. |
| Mobile | Mobile will later become **its own Pih app**. Reskin/polish is deferred in Phase 2; this document inventories its touchpoints so nothing is forgotten. |

---

## 2. Name, tagline, and voice

### 2.1 Canonical names

| Thing | Canonical form | Usage rules |
| --- | --- | --- |
| Product | **Pih** | Always capitalized `Pih` in prose. Code/CLI/package/bundle identifiers stay lowercase `pih` (`dev.pih.app`, `pih://`, `~/.pih`, `pih.yaml`, `pih-data.json`). |
| Tagline (Chinese) | **「Pi 的原生桌面端」** | Owner's positioning line. Use verbatim where a Chinese tagline is needed. |
| Tagline (English) | **Pi's native desktop** | English equivalent. Do not add "parallel agentic desktop IDE" as the headline; that is current `package.json` description and should be retired in Phase 2. |
| Agent engine | **Pi** | Refers to the upstream Pi coding agent (`earendil-works/pi`). Pih hosts Pi; Pih does not claim ownership of Pi. |
| Pih desktop | **Pih** (or "Pih desktop") | The Electron desktop app. Never "Pih IDE" as the primary label; "desktop" is the product shape. |
| Future mobile app | **Pih Mobile** (working name) | Its own app later; not renamed in Phase 2. |
| Upstream foundation | **Orca (MIT)** | Only in attribution, license/notice files, historical internal audit docs, and legacy technical identifiers. Never in product UI copy. |
| Reused optical suite | **Obsidian Prism** (RMvdesi, GPL-3.0-only) | Attribution and legal text only. Never used as Pih's product name or to imply endorsement (see [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md)). |
| Command palette | **command palette** (cmdk; `Cmd/Ctrl+J` worktree/global palette `worktree.palette`) | Feature name stays; copy should present Pi commands/sessions first, not "Orca palette". |

### 2.2 Voice

**Short, confident, concrete, no AI-slop.**

- Lead with what the user can do, not with adjectives. One idea per sentence.
- No exclamation marks, no hype, no filler. Banned words: *seamless, supercharge, unleash, effortless, revolutionary, game-changing, empower, AI-powered, next-generation, reimagine*.
- No anthropomorphizing the app ("Pih thinks…", "Pih wants…"). Neutral process language while work is pending; result verbs only when real result data exists (existing styleguide rule).
- Say **Pi** when describing the agent session; say **Pih** only for the desktop product and its own features.
- Say **Shell** / **Command** for shell execution; say **Terminal** only when referring to the optional real terminal surface or its settings.
- Chinese copy mirrors the same restraint: short, concrete, no marketing filler; use the canonical labels in §2.1 and the terminology table in [PI_FIRST_DESIGN_LANGUAGE.md](./PI_FIRST_DESIGN_LANGUAGE.md).

| Context | Prefer | Avoid |
| --- | --- | --- |
| README opening | "Pih is Pi's native desktop." | "Orca is an agent development environment…" / "Pih is a parallel agentic IDE…" |
| First-run title | "Start with Pi" | "Pick your default agent" / "Chat or Terminal" |
| Empty session | "Ask Pi to change something in this workspace." | "Unleash your AI agents!" |
| Shell result | "Shell command finished · exit 0" | "Terminal execution succeeded!" |
| Secondary layer | "Assistants, automations, and multi-task collaboration" | "Orca Bots fleet" / "Worker swarm" |
| Attribution | "Built on Orca (MIT) and Obsidian Prism (GPL-3.0-only)." | Removing notices or calling Pih an official Obsidian Prism release. |

### 2.3 What stays attributed

| Upstream | License | Where attribution must remain | Can it be removed after Prism? |
| --- | --- | --- | --- |
| **Orca** (`stablyai/orca`, snapshot `decedf761654564b1912016e0bfb5ce8e4bd0e51`) | MIT | `LICENSE` (copyright lines / MIT text in notices), `THIRD_PARTY_NOTICES.md`, README attribution, internal isolation docs | No — MIT notice must remain in the combined distribution. |
| **Pi** (`earendil-works/pi`) | Upstream project license | README "Built for Pi" section, Help/About links, docs; do not imply Pi is a Pih product | Attribution/link stays; Pi's own license applies to Pi itself, not to Pih's code. |
| **Obsidian Prism** (`RMvdesi/obsidian-prism`) | GPL-3.0-only | `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, README attribution, About/Settings legal UI, per-file modification headers | No — see [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md) §2. |
| Prism absorbed MIT components (`0DNANCY/agy-claude-style`, `ATtacK030130/antigrative-dashboard`, `LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider`, `yiheng8023/antigravity-chinese`) | MIT | `THIRD_PARTY_NOTICES.md` / `NOTICE` inherited from Prism | No — preserve notices for reused pieces. |
| Existing bundled third parties (e.g. `resources/licenses/**`: ripgrep, heic-to, fonts, emojibase, shadcn) | Their own licenses | `THIRD_PARTY_NOTICES.md` and `resources/licenses/**` | No. |

---

## 3. Current state at baseline `deff66c3`

What is already Pih-branded (Wave 1–4):

- Runtime identity is isolated: `src/shared/pih-identity.ts` (`Pih`, `pih`, `dev.pih.app`, `pih://`, `~/.pih`, `pih.yaml`, `pih-*` data/socket names); guarded by `src/main/isolation/pih-isolation.test.ts`.
- Static QA baseline is green: `node config/scripts/design-qa/brand-leak-scan.mjs` → 0 findings; `pnpm test src/renderer/src/i18n/brand-copy.test.ts --maxWorkers=2` green.
- Help links already point to Pih/Pi (`src/renderer/src/components/sidebar/chrome/help-links.ts`), onboarding copy, tray labels, menu labels (`About Pih`, `Open Pih`), OAuth/loopback pages, and the English locale catalog were renamed in Wave 4.
- Tray assets are `resources/tray/pih-menu-barTemplate*.png`; app-icon previews are `src/renderer/src/assets/app-icons/pih-*.webp`; packaging uses `appId: dev.pih.app`, `productName: Pih`, `executableName: Pih` / `pih`, artifacts `pih-*`.

What is still Orca-era or unverified (the real work for Phase 2):

- `README.md` is still the Orca README: Orca hero image, `orca.dev` links, Orca Discord/X, full list of removed non-Pi agents, Orca CLI copy, Orca mobile badges.
- `docs/readme/README.*.md` (9 translations), `docs/assets/**` (Orca screenshots/hero/feature wall), `docs/STYLEGUIDE.md` ("Orca UI Style Guide"), and `docs/site/**` (72 MDX pages plus Orca site chrome, `orca.dev` canonical URLs, Orca branding, removed-agent docs, old terminal-first model).
- `docs/PIH_ARCHITECTURE_AUDIT.md`, `docs/WAVE3_*`, `docs/WAVE4_*` are internal historical plans; they can keep historical Orca references but are not user-facing docs and should be marked/kept internal rather than linked from the README.
- Internal identity names that are intentionally still Orca in code (allowlisted): `ORCA_*` compatibility/stripping, `orca-plugin.json`, `orca-catalog.json`, `~/.orca-remote` remote-host path, `X-Orca-Agent-Hook-Token`, `Orca journal`, and macOS helper bundle names (`Orca Computer Use.app`, `Orca Menu Bar.app`, `orca-menu-bar`) in `config/electron-builder.config.cjs` / tray bundles.
- `resources/logo.svg` is still the Orca mark and is referenced by HelpMenuItems and the README; `resources/build/icon.png`, `resources/icon*.png`, and README alts need a visual Pih pass.
- `src/main/menu/register-app-menu.ts` and tray/main i18n still use legacy key names (`menu.exploreOrca`, `tray.openOrca`) and some internal Orca comments; user-facing defaults are Pih but key tidy-up is pending.
- Mobile (`mobile/`) is entirely Orca-branded: `mobile/app.json` (`name: Orca`, `slug: orca-mobile`, `scheme: orca`, `bundleIdentifier: com.stably.orca.mobile`, `package: dev.orca.app`), `mobile/README.md`, icons/splash, bot mascots, Android/iOS permission prompts, `mobile/src/i18n/locales/en.json` (brand-copy test already reads it). Deferred.
- `package.json` description still reads `Pih — Pi-native parallel agentic desktop IDE`; target positioning is `Pi's native desktop`.

---

## 4. Touchpoint matrix

Owner phases reference the Phase 2 packets in §7. "Current state" is evidence at `deff66c3`, not a claim that nothing exists.

| # | Surface | Current state (baseline) | Target | Owner phase | Notes / files |
| --- | --- | --- | --- | --- | --- |
| 1 | **Repo README** | Orca README: Orca logo, `orca.dev/download`, Orca Discord/X, Orca hero and feature images, 30+ removed-agent badges, Orca CLI/mobile links. | Pih README: tagline 「Pi 的原生桌面端 / Pi's native desktop」, one Pi hero screenshot, feature grid for the real Pih feature set (main Pi + artifacts, shell cards, worktrees/tabs, assistants, automations, multi-task collaboration, Pi Ecosystem, mobile deferred note). Short "Built on Orca (MIT); optical/theme/motion components from Obsidian Prism (GPL-3.0-only)" attribution section linking `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`. No dead `orca.dev` links, no removed agents. | Phase 2 — P7 (docs/brand) | `README.md`, `docs/assets/**`. Keep `docs/readme/**` in sync or retire translations in the same packet. |
| 2 | **`docs/*` internal & styleguide** | `docs/STYLEGUIDE.md` says "Orca UI Style Guide"; `docs/PIH_ARCHITECTURE_AUDIT.md` + `WAVE3_*` + `WAVE4_*` are historical internal plans with Orca/MIT/cloud context; `docs/development.md`, `docs/styleguide/**`, `docs/agents-md-refs/**` mostly internal. | `docs/STYLEGUIDE.md` renamed to Pih UI Style Guide with Pih voice/terminology + Prism visual/motion section (cross-link [PI_FIRST_DESIGN_LANGUAGE.md](./PI_FIRST_DESIGN_LANGUAGE.md)); historical wave plans kept as internal archive (not linked from README/Help), labeled "historical, pre-brand"; remove or archive Orca-cloud-era docs that describe removed cloud/agents. | Phase 2 — P7; design/theme rules in P1/P6 | `docs/STYLEGUIDE.md`, `docs/styleguide/**`, `docs/PIH_ARCHITECTURE_AUDIT.md`, `docs/WAVE3_*`, `docs/WAVE4_*`. Remember `docs/**` is gitignored; new durable docs need `git add -f`. |
| 3 | **`docs/readme/**` translations** | 9 translated Orca READMEs (`es/fr/ja/ko/pt/ru/tr/uk/zh-CN`). | Rewrite from the new Pih README or retire translations that cannot be maintained; no Orca copy, no removed-agent tables. | Phase 2 — P7 (deferred sub-task) | `docs/readme/README.*.md`. Keep language switcher links truthful. |
| 4 | **`docs/site/**` product docs** | 72 MDX pages + Orca site chrome (`site-chrome.json`: Stably AI, orca.dev, Discord, X, YC footer); pages for removed agents (claude-code/codex/cursor/antigravity/...), cloud VMs, Orca-specific bots/CLI, terminal-first model. | Rebuild as Pih docs: Pi-first IA (Start with Pi, Shell/command cards, Artifacts/diff, Assistants, Automations, Multi-task collaboration, Worktrees/splits, Pi Ecosystem, CLI `pih`, Settings, mobile deferred). Retire pages for removed agents/cloud/enterprise; fix canonical URL/metadata/OG/llms.txt; attribution/footer legal links to Pih repo. | Phase 2 — P7 (separate workstream; large) | `docs/site/content/**`, `docs/site/src/**`, `docs/site/public/**`, `docs/site/package.json` (`@orca/docs` package name). Keep docs site build green (`pnpm check` in `docs/site`). |
| 5 | **Help / About links** | `PIH_HELP_LINKS` points to `github.com/yu7dan/pih` and `github.com/earendil-works/pi`; `HelpMenuItems.tsx` still has internal Orca prop names and imports `resources/logo.svg`; About uses Electron role `About Pih` / `Getting Started with Pih`. No legal/attribution UI yet. | Help menu rows: Pi docs, Pih changelog/releases, Pih GitHub, Getting Started with Pih; no Orca links. Add **About / Legal** surface (app menu + Settings) showing Pih version, Pi's native desktop tagline, "Built on Orca (MIT)", "Optical/theme/motion components from Obsidian Prism (GPL-3.0-only, RMvdesi)", links to `LICENSE`/`NOTICE`/`THIRD_PARTY_NOTICES.md`/source. Use Pih mark, not `resources/logo.svg` (replace art). | Phase 2 — P0 legal + P6 Help/About UI | `src/renderer/src/components/sidebar/chrome/help-links.ts` (P0), `HelpMenuItems.tsx` (P6), `src/main/menu/register-app-menu.ts` (P0 copy), new About/legal component under `components/settings/about/**` (P0). |
| 6 | **Window / menu / tray / notifications** | Window/app name `Pih`; menu labels `About Pih` etc. via `translateMain(...)` defaults; tray `Open Pih`; internal ids still `orca-menu-bar`, `Orca Menu Bar.app`, `Orca Computer Use.app` in builder; notification copy mostly renderer/main defaults; some main comments say Orca. | User-facing strings all Pih/Pi voice; window titles (`Pih`, `Pih Dev`, popout titles) and OS menu/tray labels consistent; notification titles/bodies say Pih/Pi; keep internal helper bundle ids/paths stable until a dedicated native rename (allowlisted), or rename with matching build/notarization updates. No user-facing Orca copy. | Phase 2 — P0 (copy) + native rename only if scheduled (P6/P7 owner) | `src/main/tray/system-tray.ts`, `src/main/tray/mac-menu-bar-*`, `src/main/menu/register-app-menu.ts`, `src/main/notifications/**`, `src/main/window/**`, `config/electron-builder.config.cjs`, `native/{menu-bar,computer-use}-macos/**`. |
| 7 | **Onboarding** | Wave 4 renamed copy to Pih, but flow still asks "How do you want to work with agents?" / "Pick your default agent" / step tooltip "Chat or Terminal"; Windows terminal defaults step; GitHub integrations step. | Pi-first onboarding: welcome (tagline), theme choice with Pih monochrome + optional Prism themes, **Pi** as the single default engine (no agent picker, no Chat/Terminal fork), one primary workspace action; notifications step; move Windows terminal defaults, integrations, and real-terminal setup out of primary onboarding (available in Settings / advanced). Mobile/multi-agent not in onboarding. | Phase 2 — P6 (IA/terminal policy) + P0 (locale/copy) | `src/renderer/src/components/onboarding/**` (`OnboardingFlow.tsx`, `onboarding-step-copy.ts`, `AgentStep.tsx`, `AgentSurfaceStep.tsx`, `WindowsTerminalStep.tsx`, `TerminalLaunchDemo.tsx`, landing). |
| 8 | **Landing / home / empty states** | `SplitPaneLanding` offers `New Agent` (default Pi) + terminal shortcut; default new-tab opens terminal (`tab.newTerminal`); Native Chat empty state; shell result row exists (`NativeChatShellResultRow`). | Landing/home leads with **Start with Pi** (main Pi conversation) and recent sessions/artifacts; real terminal is an on-demand secondary action, not the first/primary row. Empty states speak Pi/Pih and offer a direct next action. Shell execution is presented as structured command cards; "Open in terminal / Switch to terminal" explicit action. | Phase 2 — P6 shell/IA + P3 shell cards + P4 timeline | `src/renderer/src/components/tab-group/landing/**`, `tab-bar/create-menu/**`, `components/native-chat/host-access/**`, `components/native-chat/composer/controls/NativeChatShell*`. |
| 9 | **CLI (`pih`)** | `package.json` bin `pih` + `pih-dev`; Wave 4 improved copy; residual Orca display/env names remain in some CLI specs/agent-context/bundled guides (documented in Wave 3 plans); brand scan covers `src/cli/**` user literals. | `pih` is the only command in help, examples, error hints, and generated agent-context; worker-start defaults to Pi; no removed agents/`account`/`claude-teams`/`prepare-codex`; legacy `ORCA_*` env reads kept only as tolerant fallback, stripped at startup; no `~/.orca` prose. Decide `pihd` bin (either add or document daemon entrypoint). | Phase 2 — P0 (copy/CLI) | `src/cli/**`, `src/cli/specs/**`, `src/cli/discovery/**`, `src/cli/skills/bundled-skill-guides.ts`, `src/shared/cli/**`, `src/shared/pih-identity.ts`. |
| 10 | **Package / bundle ids / app icons / artifacts** | `package.json` name `pih`, description old positioning; builder `appId dev.pih.app`, `productName Pih`, executables `Pih`/`pih`, artifacts `pih-*`; app-icon previews `pih-blue`/`pih-watercolor`; `resources/logo.svg` still Orca mark; `resources/build/icon.png`/`resources/icon.png` need visual check; macOS helper bundles still `Orca *`; no `Casks/` directory currently. | `package.json` description → "Pih — Pi's native desktop"; verify/replace all icon art with Pih mark (app icon, tray template, menu-bar icon, README/Help logo); keep `dev.pih.app` bundle/protocol/keychain ids; keep `pih-*` artifact names across mac/win/linux; rename helper bundles only with matching native build/notarization changes; no stale Orca casks. | Phase 2 — P0 (metadata/icons) + native rename if scheduled (P6/P7) | `package.json`, `config/electron-builder.config.cjs`, `resources/**`, `native/**`, `src/renderer/src/assets/app-icons/**`, `src/renderer/src/components/settings/appearance/app-icon-urls.ts`. |
| 11 | **Error / empty / loading copy** | `brand-leak-scan.mjs` covers en.json, en-runtime-required.json, renderer `translate()`/`t()` defaults, CLI and main string literals → 0 leaks at baseline. Localized JSON values (10 non-English locales) are checked by `brand-copy.test.ts` (already green). Remaining risk: terminology/voice (agents/terminal-first), error states with removed-agent wording, and new Prism strings. | All user-facing errors/empty/loading copy follows Pih voice + Pi-first terminology; no "agent" as a generic noun where "Pi" is meant; no removed agent names; no "Orca"; no `~/.orca` user paths. New Prism-derived UI strings use Pih's i18n keys/defaults, never upstream Antigravity/Prism UI copy. Keep scanner at 0 and brand-copy test green. | Phase 2 — P0 (copy/locale) + all UI packets | `src/renderer/src/i18n/locales/*.json`, `en-runtime-required.json`, `src/renderer/src/i18n/brand-copy.test.ts`, `src/main/i18n/main-i18n.ts`, `src/cli/**`. |
| 12 | **Settings → Pi Ecosystem / Providers** | `src/renderer/src/components/settings/pi-ecosystem/**` exists (`PiEcosystemPane`, providers section, resource section, search, hook); Settings nav Groups include Agents/Pi Ecosystem/MCP/Orchestration/Bots/Automations/Terminal. | Pi Ecosystem remains the first-class provider/ecosystem destination: Providers & Auth, Skills, Extensions, Prompts, Themes; Prism theme selection lives under Appearance (four themes + Pih monochrome) with Prism attribution/legal note; Bots/Orchestration/Automations/Terminal settings become secondary/advanced sections (see design doc §4). All copy Pih/Pi voice. | Phase 2 — P5 settings/secondary + P1 (Prism theme UI) | `components/settings/pi-ecosystem/**`, `components/settings/navigation/**`, `components/settings/appearance/**`. |
| 13 | **Screenshots / social assets** | `docs/assets/readme-hero.jpg`, `readme-feature-showcase.gif`, `feature-wall/**`, `readme-features/**`, `docs/site/public/**` are Orca-branded; `docs/assets/claude-logo.svg`, `droid-logo.svg`, `wechat-qr.png` are stale/Orca-era. | Regenerate from seeded Pih builds (hidden CDP screenshots/fixtures; never real user data): hero showing one main Pi + artifacts, secondary layer shot, shell command card shot, theme gallery (monochrome + Prism themes), mobile deferred placeholder. New social preview with Pih name/tagline. Remove Orca/third-party logos not needed. | Phase 2 — P7 (screenshots/social), after P1/P6 visual baseline | `docs/assets/**`, `docs/site/public/**`, `resources/**` preview art, README `<picture>` blocks. Follow `docs/agents-md-refs` / AGENTS screenshot rules (`ORCA_BACKGROUND_LAUNCH=1`, seeded data only). |
| 14 | **Mobile touchpoints (deferred)** | `mobile/app.json` (`name: Orca`, `slug: orca-mobile`, `scheme: orca`, `bundleIdentifier: com.stably.orca.mobile`, `package: dev.orca.app`, Orca permission prompts), `mobile/README.md`, `mobile/assets/{icon,splash-icon,adaptive-icon,notification-icon}.png`, `mobile/assets/bot-mascots/**`, `mobile/src/i18n/locales/en.json` (brand-copy test reads it), `mobile/` package names `orca-mobile`, native module names/ProGuard keep rules. | **Deferred.** Later becomes its own Pih Mobile app: new app name/slug/scheme/bundle ids (`dev.pih.app.mobile` or similar), icons/splash, permissions copy, pairing copy, store listings, Fastlane metadata, screenshots, mobile README. No Phase 2 code changes beyond keeping the mobile en.json brand-copy check green and recording this inventory. | Phase 3 / future mobile workstream | `mobile/app.json`, `mobile/README.md`, `mobile/assets/**`, `mobile/src/i18n/**`, `mobile/fastlane/**`, `mobile/plugins/**`, `mobile/android/**`, `mobile/ios/**`. |
| 15 | **Legal / license / notices** | Root `LICENSE` is MIT (Lovecast Inc. Orca + Pih Contributors); `THIRD_PARTY_NOTICES.md` covers Orca snapshot only; no `NOTICE`; `resources/licenses/**` exists for bundled deps. | After Prism integration: root `LICENSE` = GPL-3.0-only full text + Pih copyright; add `NOTICE` with Prism-required clauses and upstream MIT notices; rewrite `THIRD_PARTY_NOTICES.md` header for combined GPL-3.0-only work + Orca MIT + Obsidian Prism GPL-3.0-only + Prism absorbed MIT projects + existing bundled licenses; README/About attribution; per-file modification headers. Details in [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md). | Phase 2 — P0 (prerequisite before any Prism code merges) | `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, `README.md`, `src/shared/legal/**` (new), About UI, `config/scripts/design-qa/brand-leak-allowlist.json`, `brand-copy.test.ts`. |
| 16 | **Plugins / third-party surfaces** | Plugin consent/trust/error copy is Pih in UI; real manifest names stay `orca-plugin.json` / `orca-catalog.json` (allowlisted); plugin catalog URLs may still point upstream. | Keep real file/format identifiers; Pih/Pi copy in plugin dialogs; disable/remove upstream Orca catalog/cloud endpoints already neutralized in Wave 1; no Orca marketing links. | Phase 2 — P0 (copy) / already Wave 1–4 | `components/plugins/**`, `src/shared/plugins/**`, `src/main/plugins/**`. |

---

## 5. Brand leak governance

### 5.1 What the scanner does today

`config/scripts/design-qa/brand-leak-scan.mjs` (`pnpm design-qa:brand`, also invoked by `run-acceptance.mjs`) scans:

- `src/renderer/src/i18n/locales/en.json` and `en-runtime-required.json` (all string values),
- renderer inline English defaults in `translate()` / `t()` calls across `src/renderer/src/**/*.{ts,tsx}`,
- non-technical string literals in `src/cli/**/*.{ts,tsx}` and `src/main/**/*.{ts,tsx}`.

Patterns: `\bOrca\b` (brand) and `~/.orca(?:-remote)?\b` (path). Technical literals (bare identifiers with no whitespace, code/prompt blobs >400 chars, `#!`/`CREATE TABLE`/`import ` etc.) are skipped by design. Test/fixture/generated-skill-guide directories are `pathExcludes`.

Allowlist file: `config/scripts/design-qa/brand-leak-allowlist.json`:

- `pathExcludes`: tests/fixtures/generated bundled skill guides/isolation tests.
- `pathAllowlist`: internal environment/path files (`TERM_PROGRAM`, legacy log/cache/install lookups, OAuth client name, generated hook scripts, bundled skills).
- `stringPatterns`: exact real identifiers/attribution (`orca-plugin.json`, `orca-catalog.json`, `stablyai/orca`, `github.com/stablyai/orca`, `~/.orca-remote`, `X-Orca-Agent-Hook-Token`, `Orca journal`, `Orca Computer Use`, `Orca Agents`, `Orca (MIT)`, `GNOME Orca`).

`src/renderer/src/i18n/brand-copy.test.ts` additionally checks **every** locale JSON value in `src/renderer/src/i18n/locales/*.json`, `en-runtime-required.json`, and `mobile/src/i18n/locales/en.json`, plus owned Pih copy source files/Help links.

### 5.2 Allowlist policy

1. **User-facing Orca copy is never allowlisted.** Fix the source string (or its locale value). If a string is a real legacy identifier/path or third-party name, it may be allowlisted only with an exact pattern and a reason.
2. **Narrow scope:** prefer `pathAllowlist` for a single internal file, then exact `stringPatterns`; never add a bare `Orca` pattern or a broad `.*Orca.*`. Every entry needs `reason` and must correspond to real behavior (not convenience).
3. **Attribution is not a leak.** Upstream names in `LICENSE`/`NOTICE`/`THIRD_PARTY_NOTICES.md`/README attribution/About legal text are required. Keep the *product* copy free of Orca; keep the *legal* copy precise.
4. **No copy explaining internal identity.** User-facing text says Pih; if a legacy path must still be read (e.g. `~/.orca-remote` for remote hosts), document the compatibility reason in code/tests and keep it out of prose unless truthful and necessary.
5. **Keep `brand-copy.test.ts` and `brand-leak-scan.mjs` green in every packet.** New UI strings use `translate('key', 'English default')` with Pih/Pi wording. Do not edit locale JSON in packets that do not own locales (coordinate with the copy owner).

### 5.3 Adding Prism / GPL notices without tripping the scan

- Prism attribution strings — `Obsidian Prism`, `RMvdesi`, `github.com/RMvdesi/obsidian-prism`, `GPL-3.0-only`, and the Prism `NOTICE`/`THIRD_PARTY_NOTICES` text — contain **no `\bOrca\b` match**, so they need no allowlist entry.
- Orca MIT attribution in legal/About UI: reuse the existing exact patterns `\bOrca \(MIT\)` / `stablyai/orca` / `github.com/stablyai/orca` (already allowlisted with reason "Upstream attribution URL/third-party attribution"). Write the attribution as `Orca (MIT)` (e.g. "Built on Orca (MIT)"), never a bare "Orca" sentence in user-facing UI.
- Prefer keeping full legal text in `NOTICE` / `THIRD_PARTY_NOTICES.md` / `src/shared/legal/**` and having About/Settings link to or render those documents. If a new legal module under `src/shared/legal/**` contains `Orca (MIT)` / `stablyai/orca`, add a **narrow** `pathAllowlist` entry for that file (reason: "Required upstream MIT attribution text") **only if** the existing string patterns do not already cover it. Do not add a user-facing marketing file to `pathAllowlist`.
- Do not add `~/.orca` or `~/.orca-remote` to notices/docs. `~/.orca-remote` remains allowlisted only for the real remote runtime path (existing reason).
- **Allowed future scanner expansion:** if `brand-leak-scan.mjs` is extended to `docs/`, `README.md`, `docs/site/`, `mobile/app.json`, or non-English locales, add `pathExcludes` for `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, `resources/licenses/**`, `docs/readme/**` only if those files quote upstream legal names/paths; then add exact `stringPatterns` for attribution lines. Do **not** exclude `docs/site/content/**` wholesale — product docs must be rewritten, not hidden from the scanner.
- Every patch touching Prism-derived files also carries the GPL modification header (see [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md) §2.3); comments are not scanned as user literals, and headers must name Obsidian Prism/RMvdesi accurately.
- Review gate for allowlist diffs: any new entry must state in the PR/commit why the value is not user-facing copy, and a copy test/scanner run must show 0 findings.

---

## 6. Phase plan

### Phase 1 — Decision docs (this phase)

Deliver only these three docs; no code, license, or vendoring changes.

- [x] `docs/BRAND_MAP.md` — this document.
- [x] `docs/PI_FIRST_DESIGN_LANGUAGE.md` — Pi-first design language + IA.
- [x] `docs/PRISM_REUSE_PLAN.md` — GPL-3.0 compliance + Prism inventory + integration map.

### Phase 2 — Brand implementation packets (disjoint ownership)

These packet IDs match [PI_FIRST_DESIGN_LANGUAGE.md](./PI_FIRST_DESIGN_LANGUAGE.md) §6 and [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md) §6; one writer per path. Brand work lands mainly in P0 (legal/attribution/copy/CLI), P6 (shell/onboarding/Help UI), P7 (docs/screenshots/QA), P8 (deferred mobile); design/Prism work uses the same map.

| Packet | Owns (write scope) | Work |
| --- | --- | --- |
| **P0 — Legal, attribution, brand copy & in-product identity** (prerequisite before any Prism-derived code) | `LICENSE`, `NOTICE` (new), `THIRD_PARTY_NOTICES.md`, `src/shared/legal/**` (new), `components/settings/about/**` (new legal/About UI), `components/sidebar/chrome/help-links.ts`, `src/renderer/src/i18n/locales/**`, `src/renderer/src/i18n/en-runtime-required.json`, `src/renderer/src/i18n/brand-copy.test.ts`, `config/scripts/design-qa/brand-leak-allowlist.json`, `src/cli/**`, `src/shared/cli/**`, `src/main/i18n/**`, `src/main/menu/**`, `src/main/tray/**`, `src/main/notifications/**`, `src/main/window/**` (copy/titles only), `src/main/network/**` (copy only), `src/renderer/src/main.tsx`, `src/renderer/src/popout.tsx`, `components/plugins/**` (copy), `package.json` (description/license), `resources/logo.svg`/`resources/build/icon*`/`resources/icon*`/`resources/tray/**` (brand art) | GPL-3.0-only combined license; Prism `NOTICE`/third-party notices; Orca MIT preservation; About/legal UI; Help legal links; allowlist policy additions; legal invariant test; copy voice/terminology pass (locale values + inline defaults); CLI `pih` help/agent-context; notification/tray/menu/window/plugin copy; Pih icons/metadata. Can split P0a legal + P0b copy in kickoff, same owner rule. |
| **P1 — Design tokens, themes & UI primitives** | `src/renderer/src/assets/main.css`, `src/renderer/src/assets/themes/**` (new), `src/renderer/src/components/ui/**` except `motion/**`, `src/renderer/src/app-shell/appearance/**`, `components/settings/appearance/**` | Pih monochrome baseline + 4 optional Prism themes, material/light-edge tokens, theme selector, Appearance/legal Prism note. |
| **P2 — Motion, ripple & ambient primitives** | `components/ui/motion/**`, `src/renderer/src/lib/motion/**` (new), `src/renderer/src/assets/text-shimmer.css`, `src/renderer/src/components/ambient/**` (new) | Spring presets/motion tiers, ripple/aura, stream fade helpers, smooth-caret engine; reduced motion/offscreen pause. |
| **P3 — Composer, vial, effort & shell cards** | `components/native-chat/composer/**`, `usage/**`, `session/options/**` | Context vial, effort/cut-crystal, model material, smooth caret integration, structured shell command cards + Open/Switch-terminal actions. |
| **P4 — Chat stream, artifacts & session tree** | `components/native-chat/**` except composer/usage/session-options; `components/right-sidebar/session-tree/**`; `components/artifacts/**`; `components/editor/diff/**`; `components/diff-comments/**` | Stream ink fade/status, timeline shell cards, session tree, artifacts/diff surfaces, Pi copy. |
| **P5 — Secondary layer, settings & companions** | `components/settings/**` except appearance/about; `components/bots/**`; `components/orchestration/**`; `components/automations/**`; `components/activity/**`; `components/skills/**`; `components/pet/**`; new `components/companions/**`; `components/status-bar/**`; `components/right-sidebar/**` except session-tree | Reframe Bots/Items/Automations/Orchestration as Pi assistants/secondary layer; Pi Ecosystem; Terminal settings advanced; companions default off. |
| **P6 — Shell hierarchy, terminal policy, onboarding & palette** | `src/renderer/src/app-shell/**` except appearance; `components/sidebar/**` incl. `chrome/HelpMenuItems.tsx` (excl. `help-links.ts`); `components/tab-bar/**`; `components/tab-group/**`; `components/app-rail/**`; `components/onboarding/**`; `components/terminal-pane/**`; `components/terminal/**`; `components/standalone-terminal/**`; `components/floating-terminal/**`; `components/worktree-jump/**` | Pi-first landing/new-tab order; Open/Switch-terminal actions; remove terminal-first onboarding/default-agent steps; command palette Pi-first ordering; sidebar Assistants/Projects hierarchy; Help/About visual. |
| **P7 — Docs, site, screenshots & release verification** | `README.md`, `docs/readme/**`, `docs/assets/**`, `docs/STYLEGUIDE.md`, `docs/styleguide/**`, `docs/site/**`, `docs/PIH_ARCHITECTURE_AUDIT.md`/`docs/WAVE*` archive notes, `config/scripts/design-qa/baselines.json` (integration only) | Rewrite README/docs/site to Pih Pi-first IA; remove Orca-cloud-era docs/removed-agent pages; rewrite/retire translations; regenerate seeded screenshots/social assets; keep internal wave plans as historical archive; cross-link Phase 1 docs + legal notices; final QA artifacts. |
| **P8 — Pih Mobile (deferred)** | `mobile/**` (future phase) | Separate Pih Mobile app: app.json/slug/scheme/bundle ids, icons/splash, permissions, README, store metadata, i18n; do not start until desktop brand + Prism licensing land. |

Dependency order: **P0 before any Prism code**; P1/P2 follow P0's token/allowlist contract; P3–P6 consume P1/P2; P7 after P0–P6; P8 future. Legal verification is part of P0 + P7 (read-only audit in P7).

---

## 7. Acceptance checklist

Use this as the Phase 2 sign-off list (not a Phase 1 code gate). Run checks in hidden/background mode per AGENTS.md: `ORCA_BACKGROUND_LAUNCH=1` for any Electron launch; never show/focus windows.

### 7.1 Automated / static

- [ ] `node config/scripts/design-qa/brand-leak-scan.mjs` exits 0 with **0 findings** (no new allowlist entries for user-facing copy; every new allowlist entry has a narrow pattern + reason).
- [ ] `pnpm test src/renderer/src/i18n/brand-copy.test.ts --maxWorkers=2` passes; all 11 locale JSONs + `en-runtime-required.json` + `mobile/src/i18n/locales/en.json` contain no `\bOrca\b` outside the explicit legacy/attribution list and no `~/.orca` user copy.
- [ ] `node config/scripts/design-qa/token-palette-scan.mjs` has no regression against `baselines.json`; `node config/scripts/design-qa/motion-reduce-scan.mjs` has no increase (and touched surfaces at zero).
- [ ] `rg -n "orca\.dev|stablyai/orca|discord\.gg/fzjDKHxv8Q|x\.com/orca_build" README.md docs/site docs/readme` returns no product links (attribution/legal links to upstream repo excepted and allowed).
- [ ] `rg -n "~/.orca" src/renderer/src/i18n src/main src/cli` has no user-facing hits outside the allowlisted internal legacy paths.
- [ ] `pnpm tc:node`, `pnpm tc:web`, `pnpm tc:cli` pass; touched unit tests pass; `pnpm check:changed` once at integration (never `--no-verify`).
- [ ] `pnpm build:electron-vite` passes; `pnpm test src/main/isolation/pih-isolation.test.ts --maxWorkers=2` passes.

### 7.2 Legal / attribution

- [ ] Root `LICENSE` is GPL-3.0-only full text for the combined Pih work; Orca's MIT copyright/license text is preserved in `THIRD_PARTY_NOTICES.md` (and any LICENSE notices required by Prism).
- [ ] `NOTICE` exists and preserves Obsidian Prism's required clauses: copyleft/source availability, attribution (`Obsidian Prism`, `RMvdesi`, source URL), modification marking, non-endorsement, absorbed MIT components, non-affiliation/trademark disclaimer.
- [ ] `THIRD_PARTY_NOTICES.md` names Orca (MIT snapshot), Obsidian Prism (GPL-3.0-only), all Prism-absorbed MIT projects, and existing bundled third parties; no notice removed.
- [ ] README has an attribution section ("Built on Orca (MIT); optical/theme/motion components from Obsidian Prism (GPL-3.0-only by RMvdesi)") with links to `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, and the public source repo.
- [ ] About/Settings legal UI shows Pih version + Orca MIT + Obsidian Prism GPL-3.0-only attribution and source link; Prism name/author not used to endorse Pih.
- [ ] Every Prism-derived/modified file carries the GPL modification header with date and change summary; origin manifest matches actual ported files.
- [ ] Repo is public with corresponding source; no closed-source repackaging path introduced (including future Pih Mobile if it reuses Prism code).

### 7.3 Product / manual

- [ ] README/docs/site first screen says **Pih** and **Pi's native desktop** / 「Pi 的原生桌面端」; full feature set appears as supporting evidence, not as an Orca agent list.
- [ ] Help/About menus contain no Orca links; every link is live (Pih GitHub/releases, Pi docs, legal notices).
- [ ] CLI: `pih` command help/examples/agent-context use `pih` and Pi-only wording; no removed-agent commands; `pih orchestration worker-start --help` is Pi-only.
- [ ] Window/menu/tray/notification strings use Pih/Pi voice; app/tray/menu-bar icon art is Pih (no Orca whale mark in `resources/logo.svg`, `resources/build/icon.png`, tray templates, or README/Help logo).
- [ ] Onboarding starts with Pi (no Chat/Terminal fork, no default-agent picker); real terminal setup is not in primary onboarding.
- [ ] Settings → Pi Ecosystem shows Providers & Auth, Skills, Extensions, Prompts, Themes; Appearance shows Pih themes with Prism attribution/legal note (after design/Prism packets).
- [ ] New screenshots/social assets are generated from seeded Pih builds (no real data, no Orca UI), show the Pi-first hierarchy, and are referenced consistently in README/docs/site.
- [ ] Mobile inventory is recorded and mobile remains explicitly deferred; no accidental partial rename breaks mobile pairing/builds.

---

## 8. Open questions for owner review

1. **Default theme after Prism integration**: keep Pih monochrome as the default and offer all four Prism themes as optional, or make Obsidian Dark the default? (Design doc §5 proposes Pih monochrome default + Prism themes as selectable skins.)
2. **English product tagline casing**: "Pi's native desktop" vs "Pi’s native desktop" (curly apostrophe in UI) — pick one for all copy.
3. **Helper bundle names**: rename macOS `Orca Computer Use.app` / `Orca Menu Bar.app` / `orca-menu-bar` in Phase 2, or keep them as allowlisted internal identities until a native build/notarization window?
4. **Docs site fate**: rebuild `docs/site/**` as full Pih documentation in Phase 2, or retire the site and start with a single `docs/` set + README? (This plan assumes rebuild, but scope can be reduced.)
5. **Mobile name/IDs**: confirm `Pih Mobile` working name and future bundle namespace when the separate app starts (deferred).
