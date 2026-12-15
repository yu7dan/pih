<h1 align="center">
  <img src="docs/assets/pih-mark.svg" alt="Pih" width="76" />
  <br />
  Pih
</h1>

<p align="center">
  <strong>Pi's native desktop</strong> · <strong>Pi 的原生桌面端</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--only-0b0c0e?style=flat-square" alt="License: GPL-3.0-only" /></a>
  <img src="https://img.shields.io/badge/Pi-1.7.0%2B-0b0c0e?style=flat-square" alt="Pi 1.7.0 or later" />
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-0b0c0e?style=flat-square" alt="macOS, Windows, Linux" />
  <img src="https://img.shields.io/badge/version-0.0.1-0b0c0e?style=flat-square" alt="Version 0.0.1" />
</p>

<p align="center">
  <sub><a href="docs/README.zh-CN.md">中文</a> · English</sub>
</p>

<p align="center">
  <img src="docs/assets/pih-hero.png" alt="Pih desktop screenshot: projects in the sidebar, one main Pi conversation with shell card and composer, and files beside it" width="960" />
</p>

Pih is a native desktop workbench for [Pi](https://github.com/earendil-works/pi). One main Pi conversation sits at the center, with files, diffs, previews, and results beside it. Projects and worktrees frame the work; assistants, automations, and multi-task collaboration stay one layer down.

## What is Pih

- **Pi-only, not a fleet.** Pih hosts the upstream Pi coding agent as its single engine (Pi 1.7.0+ over RPC). There is no default-agent picker and no other agent to configure.
- **Desktop-native.** Electron app for macOS, Windows, and Linux. Real workspaces on disk, real git worktrees, a real terminal when you ask for one.
- **Built on Orca (MIT).** Pih inherits Orca's mature layout, runtime, and feature foundation, then rewrites the hierarchy around Pi. Optical UI, themes, and motion components are adapted from Obsidian Prism (GPL-3.0-only). See [Attribution & License](#attribution--license).

## Features

- **Pi conversation (Native Chat).** Streaming transcript, tool calls, approvals, inline visuals, and a composer built for Pi: 7 thinking levels, steer or queue follow-ups, slash commands, `!` shell mode, Extension UI, session restore, and fork from a response.
- **Session tree.** Branches, fork, rewind, and labels over Pi's session tree (`set_leaf` / `set_label`, Pi 1.7.0 RPC). The active leaf stays clear; side branches fold under their fork.
- **Workspaces and worktrees.** Projects, workspaces, git worktrees, folder workspaces, multi-tab and split panes, quick open, and session restore. Remote SSH hosts and Remote Pih Servers use the same UI.
- **Artifacts and review.** Monaco editor, `@pierre/diffs` diff viewer, Source Control, file explorer, Markdown and image previews, inline diff annotations sent back to Pi, commit and PR flows.
- **Assistants, Items, Automations.** Pi assistants (the Bots surface), their items and inbox, and scheduled or triggered automations that run Pi tasks on a repo or workspace.
- **Multi-task collaboration.** Pi subtasks with a coordinator, supervised workers, messages, and approvals, driven from the app or `pih orchestration`.
- **Pi Ecosystem and Providers.** Providers and auth, skills, extensions, prompts, and themes live in one first-class Settings home. The `pih` CLI drives the running app and headless hosts.
- **Themes, optics, and motion.** Pih Monochrome is the default; Obsidian Dark, Warm Charcoal, Daylight Crystal, and Warm Alabaster are presets ported from Obsidian Prism. Themes change the palette only — Prism's optics are always on, placed by a material hierarchy: calm, flat working chrome; one light edge and a specular rim on raised objects (cards, code, shell cards, the composer); real glass on floating panels; cut crystal and glow on focal instruments (the context vial, the starfield thinking slider in the model picker, active indicators). The ambient glyph field greets you on landing and onboarding, a pixel companion perches on the chat composer, and spring motion, a per-word streaming fade with a gliding scroll, and a smooth caret run everywhere. Reduced motion and reduced transparency always win.
- **Shell and terminal.** Shell commands appear as structured command cards (command, exit code, duration, expandable log, copy, cancel) in the composer and chat timeline. The real terminal stays available on demand through explicit **Open in terminal / Switch to terminal** actions in the card, pane/tab menus, command palette, sidebar Advanced, and landing/new-tab menu, while new tabs and landing lead with Pi. Existing terminal panes and features keep working.
- **Later: Pih Mobile.** Mobile becomes its own Pih app in a later phase. The current `mobile/` code is not yet rebranded and is not part of this release's desktop story.

## Themes

<p align="center">
  <img src="docs/assets/pih-themes.png" alt="Pih onboarding theme step showing the five theme presets: Pih Monochrome default, Obsidian Dark, Warm Charcoal, Daylight Crystal, Warm Alabaster" width="960" />
</p>

Pih Monochrome is the default baseline: neutral chrome, hairline borders, and color reserved for state. The four Prism-derived presets map onto the same semantic tokens, so components do not fork per theme. Reduce-transparency and reduced-motion settings win over every effect.

## Structured shell cards

<p align="center">
  <img src="docs/assets/pih-shell-card.png" alt="Pih structured shell command card with command, exit 0, duration, output log, copy and Open in terminal over the composer" width="960" />
</p>

Shell execution is a desktop-native object powered by Pi's RPC bash tool and the internal PTY. Long logs clamp and expand, status only appears from real result data, and **Open in terminal** hands the same workspace to a full PTY pane when you need an interactive shell. Bots, workers, and PTY-dependent features keep using the internal PTY.

## Screenshots and diagrams

<p align="center">
  <img src="docs/assets/pih-architecture.svg" alt="Pih architecture: Electron desktop with renderer and main process, Pi engine over RPC, shared runtime and CLI, SSH hosts and Remote Pih Servers" width="960" />
</p>

<p align="center">
  <img src="docs/assets/pih-hero-obsidian-dark.png" alt="Pih in the Obsidian Dark theme with Pi chat, shell card and composer" width="960" />
</p>

<p align="center">
  <img src="docs/assets/pih-landing.png" alt="Pih split-pane landing in Daylight Crystal with Start with Pi, Browser, Markdown and More/Open terminal" width="816" />
</p>

<p align="center">
  <img src="docs/assets/pih-session-tree.png" alt="Pih session tree panel over Pi chat in Obsidian Dark" width="816" />
</p>

<p align="center">
  <img src="docs/assets/pih-settings-appearance.png" alt="Settings Appearance theme presets in Obsidian Dark" width="816" />
</p>

<p align="center">
  <img src="docs/assets/pih-settings-assistants.png" alt="Settings Assistants in the Daylight Crystal light theme" width="816" />
</p>

<p align="center">
  <img src="docs/assets/pih-settings-companions.png" alt="Settings Companions (on by default) with the always-on Prism look" width="816" />
</p>

The UI images on this page are **seeded demo screenshots** in `docs/assets/`, captured from hidden Electron CDP runs against a disposable demo profile (never real user data) across Pih Monochrome light/dark and the four Prism-derived theme presets. The architecture graphic remains a diagram (`pih-architecture.svg`); docs site diagrams live in `docs/site/public/docs/`.

## Quick start

Requirements:

- macOS 13.4+, Windows 10/11 (x64 or ARM64), or a modern Linux desktop
- Node.js 24 and pnpm 12.18 (matching `package.json`)
- [Pi](https://github.com/earendil-works/pi) 1.7.0 or later installed on the host that runs the workspace, with your provider signed in

```bash
pnpm install

pnpm dev     # development loop with hot reload and worktree-isolated profiles
pnpm start   # production preview build of the desktop app
pnpm build   # desktop build: typecheck, bundles, native pieces
```

Notes:

- `pnpm dev` starts the Electron dev build and prints a per-worktree profile and ports. Run agent-launched or scripted checks with `ORCA_BACKGROUND_LAUNCH=1` so windows never steal focus.
- `pnpm build:electron-vite` builds only the main/preload/renderer bundles. Platform packaging uses `pnpm build:mac`, `pnpm build:win`, or `pnpm build:linux`.
- Prebuilt installers, when published, live on [GitHub Releases](https://github.com/yu7dan/pih/releases).
- Pi CLI and provider setup are covered in [Settings → Pi Ecosystem](docs/site/content/docs/ecosystem/pi-ecosystem.mdx) and [Install](docs/site/content/docs/install.mdx) in the docs source.

## Documentation

- **Docs site source** — [`docs/site/`](docs/site/README.md). Pi-first product docs: Install, Start with Pi, Shell, Session tree, Workspaces, Review, Assistants, Automations, Collaboration, Pi Ecosystem, CLI, Settings, Troubleshooting, Attribution.
- **中文简介** — [`docs/README.zh-CN.md`](docs/README.zh-CN.md).
- **UI style guide** — [`docs/STYLEGUIDE.md`](docs/STYLEGUIDE.md), [`docs/styleguide/components.md`](docs/styleguide/components.md), and [`docs/styleguide/color.md`](docs/styleguide/color.md).
- **Design and brand decisions** — [`docs/BRAND_MAP.md`](docs/BRAND_MAP.md), [`docs/PI_FIRST_DESIGN_LANGUAGE.md`](docs/PI_FIRST_DESIGN_LANGUAGE.md), [`docs/PHASE1_DECISIONS.md`](docs/PHASE1_DECISIONS.md), [`docs/PRISM_REUSE_PLAN.md`](docs/PRISM_REUSE_PLAN.md).
- **Development** — [`docs/development.md`](docs/development.md), [`docs/readme/ci-runners.md`](docs/readme/ci-runners.md), and [`docs/readme/worktree-storage-maintenance.md`](docs/readme/worktree-storage-maintenance.md).
- **Prism origin manifest** — [`docs/PRISM_ORIGIN.md`](docs/PRISM_ORIGIN.md).

## Architecture overview

Pih is an Electron app with a React 19 renderer and a main process that supervises the Pi engine over RPC.

- **Renderer** — the Pi conversation, composer, session tree, artifacts, Monaco, diff viewer, secondary surfaces (assistants, automations, collaboration), settings, themes, and optical primitives. Tokens live in `src/renderer/src/assets/main.css`; Prism-derived palettes and material tokens live in `src/renderer/src/assets/themes/`.
- **Main process** — windows, menus, tray, notifications, IPC, runtime and daemon lifecycle, remote host gateway, and the Pi RPC session supervisor. Pi sessions run as upstream Pi (1.7.0+) processes; Pih does not patch or replace Pi.
- **Shared runtime and CLI** — profile and session state under `~/.pih`, the internal PTY host, and the `pih` command (`pih serve` for headless hosts). `pih orchestration`, `pih worktree`, `pih automations`, and the rest of the CLI talk to the running runtime.
- **Compute** — local workspaces by default; SSH hosts and Remote Pih Servers for other machines; folder workspaces for non-git projects.

Phase 2 packets P0–P6 are merged on `main`: legal/brand foundation and Pi-first copy (P0), Pih Monochrome plus four Prism theme presets and optical tokens (P1), motion/ambient primitives (P2), composer optics and structured shell cards (P3), chat stream/artifacts/session-tree polish (P4), secondary layer and companions (P5), Pi-first shell hierarchy, onboarding, command palette and terminal on demand (P6), and Phase 2.1 always-on Prism optics, on-by-default companions and full Prism ambient/motion. P7 docs and seeded screenshots ship with this pass; the version stays `0.0.1`.

## Attribution & License

Pih is licensed as a combined work under **GPL-3.0-only** ([LICENSE](LICENSE)). Complete corresponding source is available at [github.com/yu7dan/pih](https://github.com/yu7dan/pih).

Pih is built on **Orca (MIT)** ([github.com/stablyai/orca](https://github.com/stablyai/orca), Copyright (c) 2026 Lovecast Inc.). Orca's MIT license text is preserved in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Optical UI, theme, motion, and companion components are adapted from **Obsidian Prism (GPL-3.0-only)** by **RMvdesi** ([github.com/RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism), inspected at commit `41c40706`, v1.1.0-beta.5). Pih is not an official Obsidian Prism release and is not endorsed by RMvdesi. Per-file modification headers and the origin manifest are recorded in [docs/PRISM_ORIGIN.md](docs/PRISM_ORIGIN.md).

[Pi](https://github.com/earendil-works/pi) is a separate upstream project that Pih hosts. Pih does not claim ownership of Pi, and Pi's own license applies to Pi itself.

See [LICENSE](LICENSE), [NOTICE](NOTICE), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and [docs/PRISM_ORIGIN.md](docs/PRISM_ORIGIN.md) for the full notices, absorbed MIT components, bundled third-party licenses, and non-affiliation disclaimers.
