# Pi-First Design Language & Information Architecture

Status: Phase 1 decision/planning document for owner review (baseline `main` at `deff66c3`, Waves 1–4 complete). Docs only; no source changes in this phase.

Companion docs: [BRAND_MAP.md](./BRAND_MAP.md) (naming, voice, touchpoints, leak governance) and [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md) (GPL-3.0 compliance, Obsidian Prism inventory and integration map).

---

## 1. Owner decisions baked into this design

- **Product**: Pih — 「Pi 的原生桌面端」 / **Pi's native desktop**. The full feature set is supporting evidence, not the hero.
- **Keep every existing feature**: Bots, Items, Automations, Orchestration / multi-Worker, Worktrees / multi-tab splits, Native Chat, PTY, Monaco, `@pierre/diffs`, Source Control / Files, Settings, command palette (cmdk), Pi Ecosystem / Providers, mobile.
- **Hierarchy shift**: Orca's orchestration-first layout becomes **Pi single-agent-first**. The primary surface is **one main Pi conversation + artifacts** (files / diff / preview / result). Bots, Items, Automations, Orchestration, Workers, and worktrees stay, but as a **secondary, expandable layer** (sidebar / drawer / expanded views), not the visual protagonist. Bots are reframed as **Pi companions / assistants / automations**, not a multi-agent fleet. Keep Orca's mature layout and architecture foundations where useful.
- **Terminal policy**: desktop-first. Remove terminal as a primary/first-class entry, tab, or default view. Present shell execution as desktop-native **structured command cards** (command / output / exit code / duration / expandable log) powered by Pi RPC bash / internal PTY. Keep a real terminal available **on demand** through an explicit action (e.g. **Open in terminal / Switch to terminal**), documented and kept out of primary onboarding. Bots / Workers / PTY-dependent features keep working through the internal PTY.
- **Prism**: directly reuse Obsidian Prism's code under `GPL-3.0-only` (combined Pih distribution becomes GPL-3.0-only; see [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md)). Take 「全要」: optical details (512K context vial, effort slider / cut-crystal, frosted/glass layers, light-edge textures), all four themes (Obsidian Dark, Warm Charcoal, Daylight Crystal, Warm Alabaster; adapted/optional), damped-spring motion engine / ripple / stream choreography / smooth caret, pixel companions / mascots (default-off optional easter egg), etc. Preserve Pih's monochrome foundations where appropriate while integrating Prism's richer skin/material system as themes/layers.
- **Mobile**: later becomes its own Pih app; reskin/polish is deferred. Mobile touchpoints are inventoried in [BRAND_MAP.md](./BRAND_MAP.md) §4 row 14.

---

## 2. Core principles

### 2.1 One main Pi first

- The default working surface is **one main Pi conversation** in the active workspace. Opening a workspace, a new tab, or the landing surface should lead to Pi, not to a terminal, an agent picker, or a multi-agent dashboard.
- One conversation is the anchor: the user can read the turn stream, steer/queue, inspect artifacts, and open branches without the UI competing for attention.
- Multi-tab, splits, and multiple sessions remain fully supported; "one main Pi" is a **hierarchy** rule (what gets the visual weight and default entry), not a limit on capability.

### 2.2 Conversation + artifacts are the hero

- The Pi conversation and its results are equal citizens: timeline, code blocks, structured shell command cards, diffs, previews, artifacts, session tree, Monaco, `@pierre/diffs`, file explorer and source control live beside the conversation in panes/splits.
- Results should land next to the conversation that produced them (`Artifacts`, `Diff`, `Files`, `Preview`), with the conversation remaining the primary axis.
- Empty/loading/error states always say what Pi/Pih is doing and offer one direct next action; never overclaim a result.

### 2.3 Orchestration, assistants, and automation as a second layer

- **Bots = Pi companions / assistants / automations**, not a fleet of agents. They live in an expandable sidebar section and their own pages; they are not the app's identity.
- **Orchestration / multi-Worker = multi-task collaboration**: a secondary, expandable layer (drawer / expanded view / advanced page) for splitting a task across workers and bringing results back. User-facing wording leads with "multi-task collaboration / Pi subtasks"; "Workers" stays as an advanced term if needed.
- **Items** and **Automations** are supporting surfaces under the assistant/automation layer.
- **Worktrees / projects / tabs / splits** stay as the workspace container and navigation model; they frame the work but don't become the hero.
- Keep Orca's mature layout/architecture (app shell, left sidebar, tab strip, splits, right sidebar, status bar, cmdk, settings navigation) where it serves this hierarchy; change presentation, ordering, labels, and visual weight — not the underlying feature set.

### 2.4 Desktop-native, never terminal-first

- Shell execution is a **desktop-native structured object**, not a raw terminal tab:
  - Command (with shell/context), live/streamed output, final output, exit code, duration, expandable/collapsible log, copy, cancel, and "Open in terminal / Switch to terminal".
  - Powered by Pi RPC bash / internal PTY; multiple commands appear as stacked cards or grouped results, not an xterm surface by default.
- The real terminal remains available on demand: an explicit **Open in terminal** / **Switch to terminal** action from a session, shell card, pane menu, command palette, or shortcut. It is documented in Help/docs/Settings → Terminal (advanced), not in primary onboarding.
- Bots, Workers, and any PTY-dependent feature keep using the internal PTY unchanged; terminal availability is an exposure/ordering change, not a removal of PTY capability.

### 2.5 Calm monochrome + optical texture

- Pih's monochrome foundation stays the substrate: neutral chrome, hairline borders, state-only color (selection, destructive, git, warning/success), Geist typography, existing semantic tokens in `src/renderer/src/assets/main.css`.
- Prism's richer skin/material system enters as **themes/layers** and **focal optical details** (composer, context vial, effort/cut-crystal, active indicators, frosted popovers/sheets), not as a site-wide rainbow or as Antigravity DOM overrides.
- Four optional themes: **Obsidian Dark**, **Warm Charcoal**, **Daylight Crystal**, **Warm Alabaster** (exact names as upstream descriptive names; attribution/notice required). Keep a Pih monochrome baseline as the default unless the owner chooses otherwise (see §8).
- Light-edge textures, glass/frost, and faceted surfaces must preserve contrast and readability in light and dark, and degrade gracefully under `prefers-reduced-transparency` / `data-reduce-effects`.

### 2.6 Motion with damped-spring physics

- Motion is a quiet signal of state change, not decoration: press feedback, sliding indicators, collapse/reorder, streaming ink, active state, counters.
- Use damped-spring physics (Prism spring presets + Pih's Wave 4 motion tokens/primitives) with short durations and compositor-only transforms/opacity. No `framer-motion` dependency.
- Respect reduced motion everywhere: `motion-reduce:`, `data-motion` global fallback, `prefers-reduced-motion`, `data-reduce-effects`, offscreen pause, no animation on keyboard-driven highlighters, no hover bounce on list rows, no motion longer than ~320ms except ambient loops/shimmer.
- Ambient/optical motion (ripple/aura, stream choreography, smooth caret, companions) is opt-in/tiered and can be turned off; `0fps`/paused when hidden or under reduced motion.

---

## 3. Information architecture / hierarchy map

### 3.1 Layer model

| Layer | Surface | Default state | Primary entry | What belongs here | Notes |
| --- | --- | --- | --- | --- | --- |
| **Primary** | **Home / landing** | Default for empty workspace/pane | App start, workspace open, new tab | "Start with Pi", recent Pi sessions, recent artifacts, workspace picker | No terminal-first row, no default-agent picker, no Chat/Terminal fork. |
| **Primary** | **Main Pi session** (`NativeChat`) | Default tab for a workspace | Landing, tab strip, sidebar session row, command palette | One main Pi conversation: turns, reasoning, tool calls, shell command cards, approvals, errors/retry, branch/session tree | The visual protagonist. Multiple sessions/tabs/splits still supported. |
| **Primary** | **Composer** | Always visible in a Pi session | Session surface | Prompt editor, Pi slash commands, thinking/effort, model picker, context vial, attachments, dictation, steer/queue, shell mode (`!`) and command cards | The command center. Prism's key optical surfaces live here (vial, effort/cut-crystal, glass, smooth caret). |
| **Primary** | **Artifacts / results** | Beside or split with the conversation | Right pane, split, tab, session result links | Diff / combined diff (`@pierre/diffs`), Monaco editor, file explorer, source control, file previews, browser preview, artifacts | Conversation + artifacts are the hero; results link back to the producing turn. |
| **Primary** | **Session branches** | On demand inside a session | Session header / right sidebar / command palette | Pi session tree: branches, labels/bookmarks, switch, fork, rewind | Calm tree/detail view; does not compete with the transcript. |
| **Secondary** | **Projects / worktrees / workspaces** | Left sidebar visible, collapsible | Sidebar, workspace switcher, command palette | Projects, worktrees, sessions, workspace cards, status | Mature Pih/Orca navigation; technical "worktree" wording stays where it is the real concept. |
| **Secondary** | **Assistants (Bots)** | Expandable sidebar section / dedicated page | Sidebar "Assistants" (legacy label "Bots" allowed internally), rail, command palette | Pi companions/assistants, their chat, items, schedules, sharing | Reframed as Pi assistants, not a multi-agent fleet. Default visible but secondary; collapsible. |
| **Secondary** | **Multi-task collaboration (Orchestration / Workers)** | Collapsed/advanced; expanded on demand | Sidebar/drawer/expanded view, orchestration pages, worker dock, command palette | Coordinator/worker runs, tasks, dispatches, approvals, worker sessions | Copy leads with "multi-task collaboration" / "Pi subtasks"; "Workers" is an advanced label. |
| **Secondary** | **Items** | Inside assistants / activity | Assistants page, activity inbox | Bot/assistant items, item conversations, handoffs | Keep feature; secondary. |
| **Secondary** | **Automations** | Rail/sidebar destination | App rail, sidebar, command palette | Scheduled/triggered Pi tasks, runs, history, authoring | Keep feature; secondary. |
| **Secondary** | **Settings / Pi Ecosystem** | Modal/page on demand | App menu, rail, command palette | General, Appearance/themes, Chat UI, Pi Ecosystem (Providers & Auth, Skills, Extensions, Prompts, Themes), Agents/Pi, Bot settings, Orchestration, Automations, Terminal (advanced), Shortcuts, Integrations, Mobile, etc. | Pi Ecosystem is the first-class configuration home; Terminal is advanced. |
| **On demand** | **Real terminal** | Hidden unless explicitly opened | "Open in terminal" / "Switch to terminal" action, pane menu, command palette, shortcut, Settings → Terminal | Full PTY terminal pane/tabs/splits, shell selection, scrollback, quick commands | Not in primary onboarding, not first new-tab item, not default view. Bots/Workers/internal PTY unaffected. |
| **On demand** | **Other existing surfaces** | Accessible via rail/menu/palette | App rail, menu, command palette | Browser pane, mobile emulator, mobile pairing page, plugins/skills pages, computer use, floating workspace, activity inbox | Keep all; secondary/advanced ordering; no feature removal. |

### 3.2 Default entry and tab behavior (target)

| Moment | Target default | Terminal handling |
| --- | --- | --- |
| First launch / onboarding | Welcome → theme → **Start with Pi** → notifications → workspace | Real-terminal/Windows-terminal defaults and integrations move to Settings/advanced, not primary steps. |
| Open empty workspace | Home/landing with **Start with Pi** (or resume recent Pi session) + artifacts/recent work | Terminal appears as a quiet secondary action ("Open terminal") in more/advanced, not the first row. |
| New tab / split | **New Pi session** first; browser/Markdown/other tabs follow; real terminal under more/advanced or explicit "Open terminal" | `tab-create-menu-options.ts` currently puts terminal first; reorder so Pi/agent session/browser/file actions lead and terminal is secondary. |
| Workspace with existing Pi session | Resume main Pi session (tab strip restores); session tree available | Existing real terminal tabs remain restorable (don't destroy user state); new terminal only on explicit action. |
| Command palette | Pi actions/sessions first; "Open terminal" searchable | Keep `worktree.palette` / cmdk keyboard behavior instant. |

### 3.3 Terminal exposure specification

1. **Structured shell cards (primary shell UX)**
   - Triggered by Pi's shell/bash tool execution and composer `!` shell mode.
   - Card anatomy: command line (monospace), status (running / exit code / failed), duration, output body (streamed then final, clamped with expand/collapse for long logs), stderr distinction, copy, cancel (while running), dismiss/collapse, and **Open in terminal** / **Switch to terminal** when the user wants an interactive shell.
   - Existing baseline: `src/renderer/src/components/native-chat/composer/controls/NativeChatShellSurfaces.tsx` + `NativeChatShellResultRow.tsx` + `NativeChatShellPill.tsx`. Evolve into a shared command-card primitive; keep Pi RPC/internal PTY execution unchanged.
   - Errors show real exit status/output; never claim success without result data.
2. **Real terminal (on demand)**
   - Entry points: (a) session/pane header menu "Open in terminal" / "Switch to terminal"; (b) shell command card action; (c) command palette "Open terminal"; (d) optional keyboard shortcut (`tab.newTerminal`, documented under Settings → Shortcuts); (e) tabs already open as terminal (restored, not removed).
   - Terminal pane keeps all existing PTY features (tabs, splits, shells, search, links, quick commands, mobile driver, worker terminal integration).
   - Documentation: Help/docs "Open a terminal when you need one" page, linked from Settings → Terminal (advanced); not in onboarding primary flow.
3. **Compatibility**
   - Bots, Workers, orchestration approvals, shell cards, and any PTY-dependent feature continue using the internal PTY.
   - Remote/SSH/WSL hosts keep terminal parity; no hidden-feature regression.
   - Existing tests/fixtures for terminal launch remain valid; only default ordering/copy/onboarding changes.

### 3.4 Navigation map (current → target)

| Surface | Current (baseline) | Target hierarchy |
| --- | --- | --- |
| App rail (`components/app-rail/**`) | Tasks, Automations, Artifacts, Skills, Plugins, Mobile | Keep destinations; order Pi/Artifacts/Tasks first; Automations/Skills/Plugins/Mobile secondary; no "Orca Mobile" copy. |
| Left sidebar (`components/sidebar/**`) | Projects/worktrees + Bots split; Help/menu; Session nav | Projects/worktrees frame; **Assistants (Pi)** as collapsible secondary section; Help/About; terminal not a sidebar hero. |
| Tab strip + create menu (`components/tab-bar/**`) | Terminal first in new-tab menu; agent launch defaults Pi | Pi session first; browser/markdown/other; real terminal under more/advanced; keep splits/tabs parity. |
| Landing (`components/tab-group/landing/**`) | `New Agent` (Pi default) + terminal shortcut + files | **Start with Pi** primary; recent sessions/artifacts; terminal secondary. |
| Right sidebar (`components/right-sidebar/**`) | File explorer, source control, session tree, ports, checks, AI vault, plugins | Artifacts/files/diff/session tree primary context; other tools secondary. |
| Settings (`components/settings/**`) | General/Appearance/Chat UI/Agents/Pi Ecosystem/Orchestration/Automations/Bots/Terminal/... | Pi Ecosystem (Providers, Skills, Extensions, Prompts, Themes) + Appearance (Pih + Prism themes) first-class; Bots/Orchestration/Automations/Workers secondary; Terminal advanced. |
| Command palette (cmdk; `worktree.palette` Mod+J / Cmd+J) | Worktree/global jump + commands | Pi actions/sessions/commands first; "Open terminal" searchable; keyboard highlight stays instant. |
| Mobile page | Orca Mobile pairing | Pih Mobile (copy later; reskin deferred; touchpoints in brand map). |

---

## 4. Terminology map

Rules: internal file/component/symbol names can stay (`NativeChat*`, `bots/`, `orchestration/`, `terminal-pane/`) unless a separate refactor is scheduled; **user-facing copy** follows this table. Locale keys keep their IDs (value-only edits) to avoid breaking generated locale catalogs. Copy changes must pass `brand-leak-scan.mjs`, `brand-copy.test.ts`, and the voice rules in [BRAND_MAP.md](./BRAND_MAP.md) §2.2.

| Current Orca/multi-agent term | Where it lives (files) | Pih Pi-first wording (EN / ZH) | Copy & file implications | Owner packet |
| --- | --- | --- | --- | --- |
| Orca (product/brand) | README/docs/site/mobile/UI | **Pih** | See [BRAND_MAP.md](./BRAND_MAP.md). | P0/P6/P7 |
| "Orca Agents" / "Pick your default agent" / "How do you want to work with agents?" | `onboarding/onboarding-step-copy.ts`, `OnboardingFlow.tsx`, `AgentStep.tsx`, `settings/agents/**`, agent launch menus, `en.json` keys `...198b148b3c`, `agentSurface` | **Start with Pi** / **Pi** — 「用 Pi 开始」/「Pi」 | Remove default-agent picker and Chat/Terminal fork from primary onboarding; internal agent selection remains Pi-only (`TuiAgent = 'pi'`). | P6 + P0 (copy) |
| **Native Chat** | `components/native-chat/**`, settings Chat UI | Keep feature name **Native Chat** internally; user-facing primary label **Pi** / **Pi Chat** (e.g. "Pi" tab, "Chat" settings) | Keep existing component names; avoid "Native Chat" as the headline noun where "Pi" is clearer; keep "Native Chat" in settings/docs where it names the feature. | P4 + P0/P6 |
| **Chat or Terminal** | `onboarding-step-copy.ts` step tooltip; onboarding surface step | **Pi** with secondary **Open terminal** | Remove the fork from onboarding; terminal hint moves to advanced/Settings. | P6 |
| **Terminal** (primary entry/tab/default view) | `tab-create-menu-options.ts`, `tab-bar-static-create-menu.tsx`, `SplitPaneLanding.tsx`, onboarding `WindowsTerminalStep.tsx`, settings nav `terminal` | Shell execution: **Shell** / **命令执行**; real terminal on demand: **Terminal (advanced)** / **终端（高级）** | Reorder new-tab menu; remove terminal-first landing/onboarding; keep Settings → Terminal as advanced; add explicit Open/Switch actions. | P6 + P3 |
| **New Terminal** | `tab-create-menu-options.ts` (`new-terminal`, `new-terminal-shell`), `en.json` | For composer: **Shell command** / **命令执行**; for real terminal: **Open terminal** / **打开终端** | Keep real terminal entry under more/advanced; keep `tab.newTerminal` shortcut functional. | P6 |
| **Shell result** (current row) | `NativeChatShellResultRow.tsx`, `NativeChatShellSurfaces.tsx` | **Command card** / **命令卡片** (UI role); labels "exit 0", "running…", "Shell command finished" | Upgrade to structured card: command, output, exit code, duration, expandable log, copy/cancel, Open in terminal. Keep accessibility labels. | P3 (+ P4 timeline) |
| **Workers** | `components/orchestration/**`, worker dock/approvals, `en.json`, settings orchestration | Primary: **Pi subtasks** / **Pi 分身**; advanced label: **Workers** / **工作单元** | Reframe orchestration as multi-task collaboration; keep worker state/approval surfaces usable; don't hide capability. | P5 + P0 (copy) |
| **Orchestration / Coordinator** | Settings nav `orchestration` (`settings-navigation-capability-sections.ts`), setup examples, docs | **Multi-task collaboration** / **多任务协作** (advanced subtitle can say "Orchestration") | Secondary/expandable layer; nav group secondary; keep `orchestration` pane route and deep links. | P5 + P6 |
| **Bots** | `components/bots/**`, sidebar `SidebarBotsSplit.tsx`, `SidebarNav`/bots sections, settings bots, `en.json` | **Assistants** / **Pi 助手** (subtitle: "Pi assistants and automations") | Keep internal `bots` paths, `~/.pih/bots`, `BOT_AGENTS=['pi']`; reframe sidebar/page headlines from fleet/multi-agent to Pi assistants; keep Bots as legacy/internal label where persisted. | P5 + P6 |
| **Bot fleet / group chat / multi-agent bot copy** | `components/bots/**`, `BotGroupChat.tsx`, bot templates, `en.json` | **Pi assistants** / **Pi 助手**; "Assistants working with Pi" | Remove Claude/Codex/multi-provider fleet wording; single Pi engine. | P5 |
| **Bot Items / Items** | `components/bots/items/**`, `components/activity/**`, `en.json` | Keep **Items** / **事项** (under Assistants) | Secondary; no rename required unless copy needs "Pi items" for clarity. | P5 |
| **Automations** | `components/automations/**`, settings automations, app rail | Keep **Automations** / **自动任务** (schedule Pi tasks) | Secondary destination; Pi-only wording in authoring/run copy. | P5 |
| **Worktrees / Projects** | `components/sidebar/**`, `right-sidebar/folder-workspaces`, settings workspaces | Primary: **Projects** / **项目** and **Workspaces** / **工作区**; **Worktree** / **工作树** only where git worktree is the real concept | Keep git/worktree features and copy accuracy; don't call folder workspaces worktrees. | P6 |
| **Tabs / Panes / Splits** | `tab-bar/**`, `tab-group/**` | Keep **Tabs / Split panes** / **标签页 / 分屏** | Multi-tab/splits stay first-class navigation; new-tab ordering shifts Pi-first. | P6 |
| **Context usage ring** | `components/native-chat/usage/**`, `NativeChatContextUsageRing.tsx` | **Context** / **上下文**; optical label **Context vial** / **上下文药瓶** | Upgrade ring to Prism vial (with accessible ring fallback); data from Pi session stats; don't hardcode 512K — show real model/context window. | P3 + P1 |
| **Reasoning effort / thinking level** | `components/native-chat/session/options/controls/**` (`NativeChatEffortSlider`, `native-chat-effort-levels.ts`) | Keep **Thinking** / **思考强度**; **Reasoning effort** / **推理强度** in settings | Preserve Pi's 7 levels + cycle; Prism cut-crystal/starfield as visual layer; keyboard + readable labels. | P3 |
| **Model picker / agent** | `NativeChatModelCombobox`, `NativeChatOptionRows` | **Model** / **模型**; **Pi** as the agent | Remove generic agent/removed-model branches; Pi provider/model + CLI version. | P3 + P5 |
| **Session tree / Branch** | `components/native-chat/session-tree/**`, `right-sidebar/session-tree/**` | **Branches** / **分支** (or **Session tree** / **会话树** as page title) | Keep branch/label/fork/rewind terminology; calm secondary panel; no Codex wording. | P4 |
| **Command palette** (cmdk; `worktree.palette` Mod+J / Cmd+J) | `components/ui/command.tsx`, worktree jump, `feature-tips/CmdJPaletteTipDialog.tsx`, app rail | **Command palette** / **命令面板**; Pi actions/sessions first; **Open terminal** searchable | Keep cmdk keyboard selection instant (no animation on highlight); update placeholder/empty copy; don't rename keybinding IDs. | P6 + P1 |
| **Pi Ecosystem / Providers** | `components/settings/pi-ecosystem/**` | Keep **Pi Ecosystem** / **Pi 生态**; **Providers & Auth**, **Skills**, **Extensions**, **Prompts**, **Themes** | First-class settings home; add Prism theme layer attribution/legal note in Appearance; provider status from Pi auth (no secrets). | P5 + P1 |
| **Agent working / status** | `components/agent/status/**`, `status-bar/**`, `native-chat/messages/**` | **Pi is working** / **Pi 正在运行**; **Pi** for the agent | Replace generic "agent" where Pi is meant; keep status semantics (working / needs input / done). | P4 + P5 |
| **Mobile** | `components/mobile/**`, `mobile/**` | **Pih Mobile** (deferred) | Don't rename now; inventory in brand map; future own app. | P8/P7 |

### 4.1 Copy implementation notes

- **English defaults first**: every `translate()`/`t()` call carries an English default; update those defaults with the new wording and let the locale owner mirror values in `src/renderer/src/i18n/locales/*.json`. Do not rename keys.
- **One owner for locale JSON**: only the copy/locale owner (P0, optionally split into P0a legal + P0b copy) edits `src/renderer/src/i18n/locales/**` and `en-runtime-required.json`; other packets call `translate()` with new inline keys/defaults and list keys for the locale pass.
- **Keep real identifiers**: `orca-plugin.json`, `orca-catalog.json`, `ORCA_*` legacy reads, `~/.orca-remote` remote path, `X-Orca-Agent-Hook-Token`, `Orca journal` remain internal/allowlisted; never translate or rename those in copy.
- **Error/empty/loading copy**: Pi/Pih voice; direct next action; no overclaim; no removed agent names; no `~/.orca` user paths.
- **Command palette copy**: `Command Palette` / `Search workspaces, Pi sessions, and commands`; terminal action listed as "Open terminal" under advanced/all commands, not the top result for a pristine palette.

---

## 5. Visual system direction

### 5.1 Foundation (keep)

- **Tokens**: `src/renderer/src/assets/main.css` is canonical: neutral light/dark semantic tokens (`--background`, `--card`, `--popover`, `--floating-surface`, `--dialog-surface`, `--sidebar*`, `--worktree-sidebar*`, `--shell-frame`, `--shell-card-radius`, `--chat-*`, state colors), `--app-font-family` = Geist, `--font-mono`, radius `--radius: 0.625rem`, motion tokens (`--motion-duration-fast/base/slow`, `--motion-ease-out/in-out/spring-soft/spring-pop`).
- **Primitives**: `src/renderer/src/components/ui/**` (shadcn wrappers, `data-slot`, `cn()`, CVA) and `src/renderer/src/components/ui/motion/**` (`SlidingIndicator`, `Pressable`, `RollingCount`, `Skeleton`, `SelectionBar`, `SpringCollapse`, `useListReorderTransition`), all reduced-motion safe.
- **Rules**: `docs/STYLEGUIDE.md` + `docs/styleguide/**`; Wave 4 QA baseline: brand leaks 0, token palette 250/55/21, motion unguarded 96, CDP 16 shots pass.
- **Keep Pih monochrome for chrome**: color is state (selection ring, destructive, git decorations, status), not decoration. Prism themes/optics are an optional layer, not a rewrite of every token.

### 5.2 Prism layer architecture (add)

Use explicit layers so Prism's material system does not leak into every component:

| Layer | What it is | Where it lives | Rules |
| --- | --- | --- | --- |
| **L0 — Pih semantic tokens** | Existing roles/values in `main.css` | `src/renderer/src/assets/main.css` | Canonical names; all components read these. |
| **L1 — Theme palette layer** | Four Prism palettes + accent presets mapped onto Pih semantic roles (`background`, `card`, `popover`, `sidebar*`, `primary`, etc.) | new `src/renderer/src/assets/themes/prism-themes.css` (owned by P1) + appearance theme selector | Optional themes: Pih Monochrome (default), Obsidian Dark, Warm Charcoal, Daylight Crystal, Warm Alabaster. Automatic light/dark follow where appropriate; localStorage/settings key; no Antigravity `data-ag-cs-*` requirement. |
| **L2 — Material/optical tokens** | Glass/frost (`--glass-blur`, sheen, translucent surfaces), light-edge (1px top inset highlight, hairline gradients), smoked/faceted cards, cut-crystal accents, ambient palette | `main.css` tokens + Prism CSS recipes ported into `assets/themes/**` / component CSS modules | Gated by `data-reduce-effects` / `prefers-reduced-transparency`; blur only on floating/composer surfaces; never `backdrop-filter` on scrolling rows; contrast checked in all four themes. |
| **L3 — Motion/effects** | Damped-spring presets, ripple/aura canvas, stream ink fade, smooth caret, micro-interactions | `components/ui/motion/**`, `lib/motion/**`, new `components/ambient/**` | Tiered (`off/subtle/standard/ultra` or Pih setting equivalent); reduced-motion wins; optional ambient default subtle; companions default off. |

Mapping notes:

- **Do not** port Prism's Antigravity `!important` host selectors, `.agy-*`/`data-testid="conversation-view"` overrides, or CDP/daemon code. Port the **values, recipes, physics, and pure controllers** into Pih React components/tokens.
- **Fonts**: keep Geist / Geist Mono + system fallbacks. Do not adopt Google Sans Flex or other host fonts (availability and brand reasons).
- **Icons/brand marks**: use Pih/Pi/lucide icons; do not port Google/Gemini/Gemini Spark/Anthropic/Claude brand artwork from Prism's `animated-icons.js` / `model-glyph-crystal.js`; port motion ideas (spring/press) and neutral geometry only.
- **Namespacing**: prefer Pih-namespaced `--prism-*` / component-local variables for optical internals; P1 maps them into existing Pih semantic tokens so components don't depend on `--ag-prism-*` upstream names.

### 5.3 Optical details — where they earn their place

| Optical detail (Prism) | Pih surface | Rules / adaptation |
| --- | --- | --- |
| **512K context vial** | Composer context affordance (`NativeChatContextUsageRing` → vial), popover breakdown | Water/glass vial with fill level = actual context usage (not hardcoded 512K; label real model window). Accessible ring/percent fallback; click/hover popover; pause when hidden/reduced motion; no WebGL where 2D fallback suffices. |
| **Effort slider / cut-crystal** | Thinking/effort control in composer + session options; cut-crystal bar for high/multi-task state | Preserve Pi's 7 thinking levels, keyboard/double-click cycle, hysteresis detents; starfield/cut-crystal as material layer; reduced motion = static final state; labels readable and width-stable. |
| **Frosted / glass layers** | Composer card, floating menus/popovers/dialogs/sheets, sidebar/panel headers, command palette, notification cards | Use existing `--floating-surface`/`--dialog-surface` recipes extended with Prism glass tokens; blur only on floating surfaces; fallback solid under reduce-effects; light/dark contrast verified. |
| **Light-edge textures** | Active tab pill, cards, composer rim, sidebar seam, focus rings | 1px top specular/hairline + subtle gradient; never a rainbow border on every card; state color stays reserved. |
| **Ripple / conversation aura** | Optional ambient layer on home/landing and conversation backdrop (`components/ambient/**`) | Subtle default, opt-in stronger tiers; canvas/WebGL released when hidden/offscreen; `0fps` sleep; no ripple behind text that harms readability. |
| **Stream choreography** | Pi assistant streaming turns / thinking rows / live status | Progressive ink-fade via `CSS.highlights` or equivalent (no wrapper-node reflow); never animate whole transcript; disabled under reduced motion. |
| **Smooth caret** | Composer editor | Optional; snap to device px; measure/mutate separation; disabled under reduced motion; never break IME/composition. |
| **Pixel companions / mascots** | Optional easter egg in status bar / corner overlay (`components/pet/**` + new `components/companions/**`) | **Default off**; opt-in setting; respect reduced motion, offscreen pause, click-through, do not cover composer text; port Prism rig/habitat/bond only after notice/provenance audit. |
| **Four themes** | Appearance → Theme; follows system light/dark optionally | All four selectable; Pih monochrome stays available; theme preview fixture; no per-theme component forks. |
| **Cut-crystal/periodic picker** (optional) | Model picker/multi-task advanced view | Low priority; only if it doesn't compromise keyboard/model clarity; not required for Phase 2 MVP. |

### 5.4 Motion system

**Spring presets** (ported from `motion-engine.js` `SPRING_PRESETS`; exact numbers as reference, tunable in P2):

| Preset | Stiffness / damping / mass | Use |
| --- | --- | --- |
| `snappy` | 420 / 30 / 0.9 | Buttons, press release, small controls |
| `micro` | 440 / 24 / 0.85 | Icon/hover micro-feedback |
| `indicator` | 430 / 32 / 0.9 | Sliding tabs/segmented/sidebar indicators |
| `default` | 380 / 26 / 1 | Panels, popovers, selection bars |
| `gentle` | 260 / 26 / 1.05 | Collapse/reorder, large surfaces |
| `bouncy` | 380 / 20 / 1 | Rare easter egg/companion bounce only |

**Rules**

- Pih tokens stay (`--motion-duration-fast: 120ms`, `base: 180ms`, `slow: 280ms`, `--motion-ease-spring-soft/pop`); spring presets drive CSS/WAAPI where a real spring is needed; no new runtime dependency.
- Tiers: `off` (no motion), `subtle` (state transitions only), `standard` (default; springs on named surfaces), `ultra` (ambient/ripple/stream/caret/companions, opt-in). Reduced motion always maps to `off` for movement while preserving final state and color transitions that carry meaning.
- Motion restraint: no animation on cmdk keyboard highlighters, no animated layout above scroll positions, no hover bounce on rows, no >320ms loops except ambient/shimmer; offscreen pause and `data-animation-offscreen` conventions; blur/backdrop motion disabled under `data-reduce-effects`.
- Ambient/ripple/caret engines must expose `dispose`, pause on hidden, and respect `prefers-reduced-motion` / `data-ag-cs-motion`-equivalent Pih setting.

### 5.5 Component surface priorities

| Priority | Surface | Current files | Target direction | Prism pieces / motion | Packet |
| --- | --- | --- | --- | --- | --- |
| **1** | **Composer** | `components/native-chat/composer/**`, `NativeChatComposerPane.tsx` | Hero card; glass/frost + light edge; Pi slash/thinking/steer/shell command cards; smooth caret optional; 320/390/720 responsive | `smooth-caret`, glass/light-edge, stream-aware send/stop, Spring press | P3 (uses P1/P2) |
| **2** | **Context vial** | `components/native-chat/usage/**` | Context ring → vial (with ring fallback); popover breakdown from Pi stats; real window, no hardcoded 512K | `vial-core.js` physics + 2D fallback; usage breakdown | P3 |
| **3** | **Thinking / effort + model picker** | `session/options/controls/NativeChatEffortSlider.tsx`, `NativeChatModelCombobox.tsx` | Keep Pi 7 levels + keyboard; cut-crystal material; starfield detents; width-stable labels | `crystal-prism-core.js` shapes/glints; spring indicator | P3 |
| **4** | **Sidebar + projects/worktrees** | `components/sidebar/**` | Quiet monochrome frame; collapsible Assistants section; worktrees secondary; Help/About; no terminal hero | Glass tokens only on floating; sliding indicator/collapse spring | P6 (tokens P1/P2) |
| **5** | **Tabs / tab strip / landing** | `components/tab-bar/**`, `components/tab-group/**`, `landing/**` | Pi-first new-tab order; terminal on demand; active pill; landing `Start with Pi` | Light-edge active pill, `SlidingIndicator`, SpringCollapse | P6 |
| **6** | **Settings / Pi Ecosystem / Appearance** | `components/settings/**` | Pi Ecosystem first-class; Appearance theme selector with Pih + 4 Prism themes; Terminal advanced; bots/orchestration secondary | Theme tokens, segmented sliding indicator, glass dialogs | P1 (appearance) + P5 |
| **7** | **Assistants / Bots / Orchestration / Items / Automations** | `components/bots/**`, `orchestration/**`, `automations/**`, `activity/**`, `skills/**` | Secondary layer; Pi assistants wording; expandable; calm cards; no fleet hero | Glass cards, spring disclosure; no ambient noise | P5 |
| **8** | **Session tree / branches** | `components/native-chat/session-tree/**`, `right-sidebar/session-tree/**` | Secondary panel; active leaf; labels/branch/fork/rewind; calm tree | Spring collapse, rolling counts, focus ring | P4 |
| **9** | **Command palette (cmdk)** | `components/ui/command.tsx`, worktree jump, feature tips | Pi actions/sessions first; Open terminal advanced; instant keyboard highlight | No keyboard-highlight animation; glass popover tokens only | P6 (+ P1) |
| **10** | **Artifacts / diff / preview** | `components/artifacts/**`, `components/editor/diff/**`, `components/diff-comments/**`, Monaco, `@pierre/diffs` | Primary artifacts beside conversation; subtle surfaces; result links to turn | Light-edge cards, no heavy animation; keep diff/perf rules | P4 |
| **11** | **Status bar / notifications / companions** | `components/status-bar/**`, `components/pet/**` | Quiet status; pet default off; opt-in companions easter egg | Pixel rig/habitat (default off), motion tiers | P5 |

### 5.6 Accessibility & performance guardrails

- Contrast: all four themes + monochrome, light/dark, focus rings, selection, destructive, diff decorations meet existing contrast rules; color is never the only signal.
- Keyboard: full keyboard parity for composer, slash menu, effort slider, model picker, command palette, session tree, terminal switch action; no animation on keyboard highlighters.
- Reduced motion / transparency: every new primitive/animation/effect has reduced-motion and reduce-effects fallbacks; `motion-reduce-scan.mjs` must not increase; reduced-motion screenshots equal final state.
- Performance: compositor-only transforms/opacity; offscreen pause; no per-frame layout thrash; canvas/WebGL pause/release when hidden; no new runtime dependencies; `token-palette-scan.mjs` no regression; verify with hidden CDP screenshots and fixture matrix (`ORCA_BACKGROUND_LAUNCH=1`, seeded data only).

---

## 6. Phase 2 implementation packets (disjoint ownership)

Packet IDs are shared with [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md) §6. One writer per path; contract changes (tokens, i18n key contributions, shared props) are agreed at kickoff and landed by the owning packet. P0–P2 are foundations; P3–P6 consume them.

| Packet | Owns (write scope) | Tasks | Depends on |
| --- | --- | --- | --- |
| **P0 — Legal, attribution, brand copy & in-product identity** | `LICENSE`, `NOTICE` (new), `THIRD_PARTY_NOTICES.md`, `src/shared/legal/**` (new), `components/settings/about/**` (new About/legal UI), `components/sidebar/chrome/help-links.ts`, `config/scripts/design-qa/brand-leak-allowlist.json`, `src/renderer/src/i18n/brand-copy.test.ts`, `src/renderer/src/i18n/locales/**`, `en-runtime-required.json`, `src/cli/**`, `src/shared/cli/**`, `src/main/i18n/**`, `src/main/menu/**`, `src/main/tray/**`, `src/main/notifications/**`, `src/main/window/**` (copy/titles), `src/main/network/**` (copy), `src/renderer/src/main.tsx`, `popout.tsx`, `components/plugins/**` (copy), `package.json` (description/license), `resources/logo.svg`/`resources/build/icon*`/`resources/icon*`/`resources/tray/**` (brand art) | GPL-3.0-only combined license; Prism `NOTICE`/third-party notices; About/legal UI; Help legal links; Prism/Orca attribution rules; allowlist policy; legal invariant test; copy/locale value-only rename and terminology pass; CLI `pih` help/agent-context; notification/tray/menu/window/plugin copy; Pih icons/metadata. Can split P0a legal + P0b copy in kickoff under one owner. | None; must land before any Prism-derived source merges |
| **P1 — Design tokens, themes & UI primitives** | `src/renderer/src/assets/main.css`, `src/renderer/src/assets/themes/**` (new), `src/renderer/src/components/ui/**` except `motion/**`, `src/renderer/src/app-shell/appearance/**`, `src/renderer/src/components/settings/appearance/**` | Add Prism theme palettes/material/light-edge tokens mapped to Pih semantic tokens; default theme + 4 optional themes; theme selector/optics settings; update primitives for new tokens without changing behavior; keep monochrome default; document token layer in `docs/STYLEGUIDE.md` (coordinate with P7). | P0 contract (no code dependency) |
| **P2 — Motion, ripple & ambient primitives** | `src/renderer/src/components/ui/motion/**`, `src/renderer/src/lib/motion/**` (new), `src/renderer/src/assets/text-shimmer.css`, `src/renderer/src/components/ambient/**` (new) | Port spring presets/math + tiered motion; ripple/aura engine + ambient host; stream choreography helpers; smooth-caret engine/hook (pure, host-agnostic); all reduced-motion/reduce-effects/offscreen-pause safe; fixtures/tests for primitives only where invariant-worthy. | P1 token contract |
| **P3 — Composer optical surfaces** | `src/renderer/src/components/native-chat/composer/**`, `components/native-chat/usage/**`, `components/native-chat/session/options/**` | Context vial (actual Pi context data, accessible fallback), effort slider/cut-crystal, model picker material, smooth caret integration, structured shell command cards + Open/Switch-to-terminal actions, glass/light-edge composer. | P1 + P2 |
| **P4 — Chat stream, artifacts & session tree** | `src/renderer/src/components/native-chat/**` except `composer/**`, `usage/**`, `session/options/**`; `components/right-sidebar/session-tree/**`; `components/artifacts/**`; `components/editor/diff/**`; `components/diff-comments/**` | Stream ink fade/thinking state, shell command cards in timeline, session tree polish, artifact/diff surfaces, message/card material, Pi status copy, empty/error polish. | P1 + P2 + P3 interface for shell card |
| **P5 — Secondary layer, settings & companions** | `src/renderer/src/components/settings/**` except `appearance/**`, `about/**`; `components/bots/**`; `components/orchestration/**`; `components/automations/**`; `components/activity/**`; `components/skills/**`; `components/pet/**`; new `components/companions/**` (if added); `components/status-bar/**`; `components/right-sidebar/**` except `session-tree/**` | Reframe Bots/Items/Automations/Orchestration/Workers as Pi assistants/secondary layer; Pi Ecosystem settings; Terminal settings advanced; optional companions default off; secondary surface material/motion; copy via `translate()` keys listed for P0. | P1 + P2 |
| **P6 — Shell hierarchy, terminal policy, onboarding & command palette** | `src/renderer/src/app-shell/**` except `appearance/**`; `components/sidebar/**` (incl. `chrome/HelpMenuItems.tsx`, excluding `help-links.ts`); `components/tab-bar/**`; `components/tab-group/**`; `components/app-rail/**`; `components/onboarding/**`; `components/terminal-pane/**`; `components/terminal/**`; `components/standalone-terminal/**`; `components/floating-terminal/**`; `components/worktree-jump/**` | Pi-first landing/new-tab ordering; terminal on-demand entry points (Open/Switch actions, menu/palette/shortcut); remove terminal-first onboarding and default-agent/Chat-or-Terminal steps; command palette Pi-first ordering; sidebar Assistants/Projects hierarchy; Help/About visual; keep all terminal features/PTy paths. | P1 + P2 + P3 shell-card action contract |
| **P7 — Docs, screenshots & release verification** | `README.md`, `docs/readme/**`, `docs/assets/**`, `docs/STYLEGUIDE.md`, `docs/styleguide/**`, `docs/site/**`, `config/scripts/design-qa/baselines.json` (integration update only) | Pih README/docs/site rewrite; archive Orca-cloud-era docs; regenerate seeded screenshots/social assets; update styleguide with Pih voice + Prism layer/motion rules; run scanner/fixtures/CDP matrix and record artifacts. | P0/P1/P2/P6 (and visual packets before final screenshots) |
| **P8 — Pih Mobile (deferred)** | `mobile/**` | Separate Pih app branding/reskin in a future phase; keep mobile en.json brand check green in the meantime. | After desktop + Prism legal |

Cross-packet seam rules:

- Shared tokens/class names are defined by P1 before P3–P6 use them; don't add ad-hoc hex/shadows in consumer packets.
- `NativeChatShellResultRow`/shell card contract is defined by P3; P4 renders timeline occurrences using the shared component; P6 exposes the Open/Switch actions. No duplicate shell-card implementations.
- Locale JSON is owned by P0; all other packets add `translate('key', 'Pih default')` and leave key names stable.
- No packet removes existing functionality; terminal/Workers/Bots/Items/Automations/mobile remain reachable, just re-ranked and reframed.
- All visual verification follows AGENTS.md: `ORCA_BACKGROUND_LAUNCH=1`; hidden CDP/fixtures only; never show/focus windows; seeded data only.

---

## 7. Acceptance criteria (Phase 2 sign-off)

### 7.1 Hierarchy & terminal policy

- [ ] Opening a new workspace/pane lands on **Start with Pi** (main Pi session or landing); no default-agent picker, Chat/Terminal fork, or terminal-first step in primary onboarding.
- [ ] New-tab/split primary action opens a Pi session; terminal is not the first/primary new-tab item and is reachable via explicit **Open in terminal / Switch to terminal** actions (pane/session menu, shell card, command palette, documented shortcut).
- [ ] Structured command cards render command, streamed/final output, exit code/status, duration, expandable log, copy/cancel, and Open/Switch-to-terminal; they are powered by Pi RPC bash/internal PTY and show truthful status.
- [ ] Real terminal remains fully functional (tabs, splits, shells, search, remote/SSH/WSL, quick commands) and existing terminal tab restore works; Bots/Workers/PTy-dependent features work unchanged.
- [ ] All retained features are reachable and functional: Bots/Assistants, Items, Automations, Orchestration/Workers, Worktrees/tabs/splits, Native Chat, PTY, Monaco, `@pierre/diffs`, Source Control/Files, Settings, command palette (cmdk), Pi Ecosystem/Providers, mobile (pairing page unaffected).
- [ ] Secondary layer is visually secondary: Bots/Assistants, Orchestration/Workers, Items, Automations live in sidebar/drawer/expanded views/pages; they do not occupy the home hero or default session surface; copy says Pi assistants / multi-task collaboration, not multi-agent fleet.

### 7.2 Terminology & copy

- [ ] User-facing copy follows §4: "Start with Pi", "Pi", "Shell"/"命令执行", "Open terminal", "Pi subtasks / Pi 分身", "Multi-task collaboration / 多任务协作", "Assistants / Pi 助手", "Automations", "Pi Ecosystem".
- [ ] No user-facing Orca, removed-agent (Claude/Codex/Cursor/Antigravity/…), "default agent" picker, or "Chat or Terminal" copy in primary surfaces; `brand-leak-scan.mjs` 0 findings; `brand-copy.test.ts` green.
- [ ] Native Chat internal names remain; no key renames in locale JSON; English defaults and locale values are consistent (value-only locale pass completed).
- [ ] Empty/loading/error states give a direct next action, no overclaim, no filler; Pi/Pih voice rules from [BRAND_MAP.md](./BRAND_MAP.md) §2.2 respected.

### 7.3 Visual, themes & motion

- [ ] Pih monochrome baseline remains available and default unless owner decides otherwise; all four Prism themes (Obsidian Dark, Warm Charcoal, Daylight Crystal, Warm Alabaster) are selectable, with light/dark parity and readable contrast verified in fixtures/screenshots.
- [ ] Optical surfaces land where planned: composer glass/light-edge, context vial (with accessible ring fallback and real context data), effort/cut-crystal, active tab pill, settings/assistants calm material; no rainbow chrome or Antigravity DOM overrides.
- [ ] Damped-spring motion is integrated through `components/ui/motion/**`/`lib/motion/**`; spring presets/tokens used; no `framer-motion`; no keyboard-highlighter animation; motion ≤320ms except ambient/shimmer.
- [ ] Reduced motion / reduced transparency / offscreen pause verified; `motion-reduce-scan.mjs` no increase; `token-palette-scan.mjs` no regression; CDP reduced-motion pass matches final states.
- [ ] Pixel companions/mascots are default-off, optional easter egg; do not obscure composer/text; provenance/notices complete.
- [ ] Hidden CDP screenshot matrix and fixture shots pass (`ORCA_BACKGROUND_LAUNCH=1`), both themes + reduced motion, 0 page/console errors (or documented baseline).

### 7.4 Legal/build/QA gates

- [ ] P0 legal obligations complete: GPL-3.0-only `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, README/About attribution, per-file modification headers for Prism-derived files (see [PRISM_REUSE_PLAN.md](./PRISM_REUSE_PLAN.md)).
- [ ] `pnpm tc:node`, `pnpm tc:web`, `pnpm tc:cli`, touched unit/fixture tests pass; `pnpm build:electron-vite` passes; `pnpm test src/main/isolation/pih-isolation.test.ts --maxWorkers=2` passes; `pnpm check:changed` once at integration (never `--no-verify`).
- [ ] No regression in session restore, remote/SSH, folder workspaces, bot/worker flows, source control, diff, or command palette keyboard behavior.
- [ ] Docs (README/styleguide/Phase 2 notes) match the implemented hierarchy and theme/motion system; screenshots use seeded data only.

---

## 8. Open questions for owner review

1. **Default theme**: Pih monochrome default with Prism's four themes optional (proposed), or Obsidian Dark default?
2. **Chinese/English primary labels**: confirm `Assistants / Pi 助手` vs keeping `Bots` visible as a secondary label; confirm `Pi subtasks / Pi 分身` vs `Workers` for the advanced layer; confirm `Shell / 命令执行` vs `终端` in settings.
3. **Terminal entry placement**: how discoverable should "Open terminal" be for existing power users (command palette + pane menu + shortcut, or also a secondary button on landing)?
4. **Ambient defaults**: what default motion tier (propose `standard` with `subtle` ambient; `ultra`/ripple/companions opt-in)?
5. **Tab restore**: if an existing user has terminal tabs open, restore them as-is (proposed) even though new-tab defaults are Pi-first?
6. **Scope of Prism optional extras**: is the cut-crystal/periodic model picker in Phase 2, or deferred after the core vial/effort/themes/motion land?
