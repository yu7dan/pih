# Phase 1 decisions — owner confirmed (2026-12-15) · Pih v0.0.1

Owner confirmed the Phase 1 planning docs (`BRAND_MAP.md`, `PI_FIRST_DESIGN_LANGUAGE.md`, `PRISM_REUSE_PLAN.md`) with the following decisions. This file is the source of truth for Phase 2 packets P0–P8.

## Product & version

- Name: **Pih**. Positioning: **「Pi 的原生桌面端」 / `Pi's native desktop`** (straight apostrophe in English UI copy).
- Current version recorded as **v0.0.1** (package version `0.0.1`, git tag `v0.0.1`).
- Keep every existing feature (Bots/Assistants, Items, Automations, Orchestration/multi-Worker, Worktrees, tabs/splits, Native Chat, PTY, Monaco, @pierre/diffs, Source Control/Files, Settings, cmdk, Pi Ecosystem, Mobile deferred).
- Mobile: later becomes its own **Pih Mobile** app; reskin/polish deferred (P8).

## Pi-first design language

- Primary surface = one main Pi conversation + artifacts. Bots, Items, Automations, Orchestration/Workers, Worktrees are a secondary expandable layer; Pi single-agent is the hero, multi-orchestration remains supported.
- Terminal policy: desktop-first structured command cards; terminal is NOT a primary entry, but **remains available on demand** ("Open in terminal / Switch to terminal" from command palette, pane menu, shortcut, and shell cards). Existing terminal tabs restore as-is. Internal PTY stays for Bots/Workers.
- Labels: Bots shown as **「Pi 助手 / Assistants」** (internal paths/Bots terminology kept); Orchestration/Workers shown as **「多任务协作 / Pi 子任务」** (advanced layer); structured command cards as **「Shell / 命令执行」**; the real terminal keeps the label 「终端」.
- Terminal entry points: command palette + pane menu + keyboard shortcut + shell-card action; no terminal CTA on the landing page.
- Ambient motion default: `ultra` (full Prism palette ripple), companions on by default (opt-out) — superseded by Phase 2.1; originally proposed `standard`/opt-in.

## Themes & Prism reuse

- Default theme: **Pih Monochrome** (neutral monochrome baseline). Prism's four themes (**Obsidian Dark**, **Warm Charcoal**, **Daylight Crystal**, **Warm Alabaster**) are selectable skins with original descriptive names and attribution.
- Direct reuse of Obsidian Prism (GPL-3.0-only): combined Pih distribution is **GPL-3.0-only**; keep Orca MIT attribution in `THIRD_PARTY_NOTICES.md`; preserve Prism `LICENSE`/`NOTICE`; per-file `Ported from Obsidian Prism … Modified for Pih on 2026-12-15` headers + `docs/PRISM_ORIGIN.md` origin manifest.
- Phase 2 Prism scope: core optical details (context vial, effort slider / cut-crystal, glass/frost & light-edge textures), four themes plus default Monochrome, damped-spring/ripple/stream choreography/smooth caret, pixel companions (on by default, opt-out per Phase 2.1). Prism's Antigravity-specific/extra modules (wallpaper studio, thought translator, Omni viewer/loopback gateway, 3D periodic picker, prompt enhancer/suggester, context guard, custom CSS/fonts, side stage, codex flow, side panel vertical tabs) are **deferred / out of Phase 2 scope**; revisit later only on explicit approval.
- Pixel companions: port Prism's existing art after provenance/trademark audit; if any asset is problematic, replace with Pih-original art. (Audit complete; on by default with opt-out.)
- Mobile (if reusing Prism-derived code) is GPL-3.0-only with public source and a store-compliance/legal check before release. Schedule a legal review of the combined GPL-3.0-only distribution/notices before the first Prism-containing public release.

## Brand housekeeping

- Helper bundle names (`Orca Computer Use.app`, `Orca Menu Bar.app`, `orca-menu-bar`) stay as allowlisted internal identities until a dedicated native packaging/notarization window.
- `docs/site/**` is rebuilt as Pih documentation in Phase 2 (P7); Orca-site content is not kept live.

## Phase 2 execution order

`P0 (legal/attribution/brand copy) → P1 (tokens/themes/UI primitives) → P2 (motion/ripple/ambient) → P3/P4/P5/P6 (surfaces) → P7 (docs/screenshots/release QA)`; P8 Mobile deferred.
