# Pih UI Style Guide

UI rules for Pih — **Pi's native desktop** / **Pi 的原生桌面端**. Token values live in `src/renderer/src/assets/main.css` (canonical) and `src/renderer/src/assets/themes/` (theme presets and optical material tokens); this file documents _roles and rules_, not values.

The identity is **monochrome and quiet, with Pi at the center**: one main Pi conversation plus its artifacts are the protagonist; neutral grays carry the chrome; color is reserved for state (selection ring, destructive, git decorations, status). Pih hosts other tools (Monaco, xterm when opened, Markdown previews, diffs), so its own UI recedes and frames. When in doubt:

- Reach for **muted/accent/border** before color.
- Reach for **CSS variables** before hardcoded hex.
- Match the nearest **shadcn primitive** before writing custom CSS.
- Count the layer: is this **primary** (Pi conversation + artifacts) or **secondary** (assistants, automations, collaboration, settings)? Secondary surfaces never outrank the conversation.

Companion docs: [`PI_FIRST_DESIGN_LANGUAGE.md`](./PI_FIRST_DESIGN_LANGUAGE.md) (IA, terminology, visual/motion direction), [`BRAND_MAP.md`](./BRAND_MAP.md) (voice, naming, attribution), [`PRISM_REUSE_PLAN.md`](./PRISM_REUSE_PLAN.md) (GPL-3.0 obligations and Prism integration map).

## Deep dives

Read only when the task touches the topic:

- [`styleguide/color.md`](./styleguide/color.md): full role table, themes, git decorations, list-row states. Read when picking a surface/foreground pair or styling rows.
- [`styleguide/components.md`](./styleguide/components.md): button, primitive-picker, tooltip, icon, shortcut-chip, form, scrollbar, motion, P1 themes/optical materials, and P2 motion primitives. Read when touching one.
- [`styleguide/native-chat.md`](./styleguide/native-chat.md): Pi conversation type scale, colours, and surface rules. Read before any change under `components/native-chat/`.
- [`styleguide/ux-rules.md`](./styleguide/ux-rules.md): rationale for the UX rules below. Read when a rule's application is unclear.
- [`styleguide/ux-review-rubric.md`](./styleguide/ux-review-rubric.md): screen review rubric. Read when reviewing or polishing a screen, screenshot, or prototype.

## Pi-first hierarchy

Pih is **Pi single-agent-first**. The hierarchy is a design rule, not a feature limit: every existing feature stays reachable, but the visual weight and default entry follow this order.

1. **Primary — one main Pi conversation + artifacts.** Home/landing leads with **Start with Pi** (resume a recent session or start a new one). The session surface is the Pi conversation: turn stream, reasoning/thinking, tool calls, shell command cards, approvals, errors/retry. Artifacts live beside it or in a split: diff (`@pierre/diffs`), Monaco, files, source control, previews, session tree.
2. **Primary — composer as command center.** Prompt editor, slash commands, `!` shell mode, thinking/effort, model picker, attachments, dictation, steer/queue follow-ups. Optical details live here and only here (context vial, effort cut-crystal, glass/light-edge composer) — not as a site-wide skin.
3. **Secondary — expandable layer.** Projects/workspaces/worktrees, **Assistants** (the Bots surface; legacy label allowed internally), **Items**, **Automations**, **Multi-task collaboration** (Orchestration / Pi subtasks / workers), Settings/Pi Ecosystem. These surfaces remain first-class capabilities but never occupy the landing hero or compete with the conversation.
4. **On demand — real terminal.** A full PTY terminal pane/tabs/splits stays available through an explicit **Open in terminal / Switch to terminal** action (shell card, pane/session menu, command palette, shortcut, Settings → Terminal). It is not the default new-tab item, not the landing hero, and not part of primary onboarding. Existing terminal tabs restore as they are.

Implementation status (Phase 2): P0–P6 are merged on `main` — legal/brand copy and Pi-first locales (P0), themes and optical tokens (P1), motion/ambient primitives (P2), composer optics and the shared shell card (P3), chat stream/artifacts/session-tree polish (P4), secondary layer/settings/companions (P5), and Pi-first shell hierarchy, onboarding, palette and terminal-on-demand (P6). Phase 2.1 then made Prism optics and materials always-on across the default Monochrome shell and lifted ambient ripple (ultra/vivid Prism palette), on-by-default companions, the context vial, inline effort slider and smooth caret into the default experience. P7 docs, seeded screenshots and QA ship with the same pass. New work follows this guide and consumes the shared primitives instead of forking per-packet variants.

### Terminal policy

- **Shell execution is a structured command card**, not a raw terminal tab: command line (monospace), status (running / exit code / failed), duration, streamed then final output, stderr distinction, clamped/expandable log, copy, cancel while running, dismiss, and **Open in terminal / Switch to terminal**.
- Powered by Pi's RPC bash tool and the internal PTY. Show real exit status and output; never claim success without result data.
- **Real terminal (on demand)** keeps every PTY feature (shells, splits, search, links, quick commands, remote/SSH/WSL, worker terminals). Entry points: shell card action, pane/session header menu, command palette **Open terminal**, documented shortcut (`tab.newTerminal`), Settings → Terminal (advanced).
- Bots, workers, approvals, and any PTY-dependent feature keep using the internal PTY unchanged.
- Copy says **Shell / Command** for shell execution and **Terminal** only for the real terminal surface.

### Voice and terminology

Short, confident, concrete, no AI-slop. Lead with what the user can do; one idea per sentence. No exclamation marks, no hype, no filler. Banned words: _seamless, supercharge, unleash, effortless, revolutionary, game-changing, empower, AI-powered, next-generation, reimagine_. No anthropomorphizing the app ("Pih thinks…"); neutral process language while work is pending, result verbs only when real result data exists.

- Say **Pi** for the agent session; say **Pih** only for the desktop product and its own features. Never position Pih as a fork or skin of Orca in product copy.
- Preferred labels: **Start with Pi**, **Pi**, **Shell** / **命令执行** for command cards, **Open terminal** / **打开终端** for the real terminal, **Assistants** / **Pi 助手** for Bots, **Pi subtasks** / **Pi 分身** and **Multi-task collaboration** / **多任务协作** for orchestration, **Pi Ecosystem** / **Pi 生态** for providers/skills/extensions/prompts/themes, **Automations** / **自动任务**.
- Keep persisted/technical identifiers as they are (`orca-plugin.json`, `ORCA_*` compatibility env reads, internal `bots/` paths, `~/.orca-remote` legacy remote path). Legal attribution uses the exact wording `Orca (MIT)`; product copy never uses a bare Orca sentence.
- Chinese copy mirrors the restraint: short, concrete, no marketing filler; canonical tagline 「Pi 的原生桌面端」.
- Attribution is not a leak: Obsidian Prism (GPL-3.0-only, RMvdesi) and `Orca (MIT)` appear only in legal/About/README attribution, never as product naming or endorsement.

## Tokens

- Colors, `@theme inline` bindings, typography, scrollbars, titlebar chrome, and Pih semantic tokens live in `main.css`; theme presets and optical material tokens live in `assets/themes/`; primitives in `src/renderer/src/components/ui/`.
- Never hardcode a hex value in component code if a variable already covers it. A new token goes in `main.css` in both `:root` and `.dark`, is exposed in `@theme inline`, then used.
- Need a tint? `color-mix(in srgb, var(--token) N%, var(--background))` against an existing token, never a new hex, so light/dark parity stays automatic.
- **Themes (P1, landed):** Pih Monochrome is the default baseline; Obsidian Dark, Warm Charcoal, Daylight Crystal, and Warm Alabaster are selectable presets applied via `data-pih-theme` on the root. Presets only paint while the document scheme matches their polarity and map onto the same semantic roles, so components do not fork per theme. All P1 material tokens are namespaced `--pih-*`; see [components.md → Pih themes & optical materials](./styleguide/components.md#pih-themes--optical-materials-p1).
- **Optical material layer (P1, landed):** glass/frost, light edge, smoked surface, rim, and cut-crystal recipes are utility classes (`.pih-glass*`, `.pih-smoked`, `.pih-light-edge`, `.pih-rim`, `.pih-cut-crystal*`) built on `--pih-*` tokens. Blur belongs on floating surfaces and the composer only — never on scrolling rows or lists. Reduced transparency/reduced effects make glass solid and drop sheen/rims. Rims are single-hue; state color stays reserved.

### Groups, pill tabs, and pane cards

Canonical token definitions live in `main.css` (app canvas, pills, and layout spacing) and `terminal.css` (terminal-surface pane tokens):

- **Groups:** groups draw no frame. Main-window groups are separated by 1px seams (the `--split-divider` line, or the Settings divider color when changed from its default) whose invisible grab area reaches past the line, and kept off the tab rows beside it. The workspace content sits as a rounded hairline card (`--shell-card-radius`, `--sidebar-border`) on the shell frame (`--shell-frame`), which the rail, header row, left sidebar, right sidebar and status bar share, flush at the top edge and connected directly to the open right sidebar's 1px seam (with `--shell-card-inset` on outer edges where no sidebar or status bar frames it; when the docked app rail is visible with the left sidebar collapsed, the top 36px header row and top tab strips stay on `--shell-frame` so the card edge never crosses the traffic lights, and the rounded card starts below the header row). Tab strips sit on the pane surface (`--tab-active-base`, which resolves to `--background` for built-in themes and `--tab-bar`/`--card` for plugin themes) with a 1px `--sidebar-border` line under them, and the active pill mixes `--foreground` into that surface (`--tab-contrast-mix`).
- **Pill tabs and strip:** tabs render as pills (`rounded-md`, `h-pill`) with no underline; unfocused groups signal state through a softer active pill and muted strip actions rather than a strip tint or group opacity.
- **Pane cards:** every unzoomed workspace pane (terminals, native chat, rooms, browsers, emulators, editors, diffs, and the split landing) is one square hairline card (`PaneCard` / `.pane-card-slot` + `.pane-card`) that fills its group. Group cards keep a transparent border and overhang their clip by it on the right, bottom and left (`data-flush-edges`), so seams never double up; in forced colors a split group's focused card keeps a Highlight outline. Split terminal panes share their group's card and divide with the terminal divider line (Settings color and thickness, default 3px), each with a quiet borderless sans header (`h-pane-card-header`, `font-sans text-2xs font-medium`); single panes have no pane header. Full app pages (Settings, Activity, Space, Mobile, the rail pages, and the no-workspace landing) are not panes: their content sits flush, with no pane card.
- **Terminal surface polarity:** pane-card borders, headers, and sub-labels follow the terminal's own background polarity via `[data-pane-title-surface]` rather than the app theme, keeping custom light or dark terminal themes legible; a split leaf showing native chat overrides `[data-pane-title-surface]` to match its chat canvas.

## Color

Tokens pair a **surface** with a **foreground** that meets contrast on it; always use them together. Role summary (full table in [color.md](./styleguide/color.md)):

- `background` = app canvas; `card` = panels lifted off it; `popover` = floating menus; `input` = form field background only.
- `primary` = the single affirmative action in a flow, never decoration, hover, or secondary actions. `secondary` = lower-emphasis sibling.
- `muted` = de-emphasized text, captions, placeholders, disabled chrome; not body copy.
- `accent` = hover/active backgrounds for ghost buttons and list rows; not solid filled buttons (use `secondary`).
- `destructive` = delete/discard/irreversible actions and error states; never Cancel.
- `border` = all hairlines; `ring` = focus-visible outlines and selection halos, not persistent decoration.
- `sidebar*` only inside the worktree sidebar; `editor-surface` for Monaco/markdown editor panes, not app chrome.
- `--git-decoration-*` only for git status, never other state.
- **List rows:** idle transparent; hover `bg-accent` (`bg-sidebar-accent` in the sidebar); cmdk keyboard selection must not rely on flat `bg-accent` on light popovers/dialogs — use the `.jump-palette-item[data-selected='true']` recipe in `main.css`; the persistent current row is `bg-accent` plus `data-current="true"`. Never invent a "selected" color.
- **Theme parity:** semantic roles keep their meaning across Pih Monochrome and the four presets. Diff, git, status, and focus colors must hold contrast in all five themes and both polarities; fall back to tokens, never palette literals.

## Typography

- Sans is `Geist`, never `Inter` or system sans. Mono is `var(--font-mono)` for paths, code, terminal-adjacent UI, and anything literal.
- Body letter-spacing is set globally on `body`; don't override per component.
- Use Tailwind's scale. Common: 14px body/default buttons, 13px sidebar items and dense rows, 12px sub-text and paths, 11px uppercase meta/captions.
- Use `text-2xs` (11px) and `text-3xs` (10px), not `text-[11px]` / `text-[10px]`.
- Category labels: 11px, `font-semibold`, `uppercase`, `tracking-wider` (0.05em). Settings content uses sentence case without tracking: 14px row labels, `text-settings-detail` (12.5px) help, and `text-settings-heading` (15px) semibold section headings. Settings form rows use about 9px vertical padding (44px minimum), selects are 28px, and the centered content column is at most 720px with at least 32px side gutters. These density rules are scoped to `.settings-view-shell`; shared primitives retain their defaults elsewhere. Every Settings card that holds rows is a `SettingsGroup` (`settings/section-layout/SettingsGroup.tsx`): one 20px side inset, rules between rows, title outside the card; use its `collapse` prop, `SettingsGroupSubsection`, `SettingsGroupNestedRows` and `SettingsGroupDisclosure` instead of local padding or indents.
- Native chat has its own lint-enforced scale and colours: see [native-chat.md](./styleguide/native-chat.md).

## Radius and elevation

- Radii derive from `--radius` in `main.css`. Buttons and inputs use `rounded-md`, `Card` uses `rounded-xl`, badges use `rounded-full`. Match the existing primitive's radius; don't introduce a new one.
- Three elevation levels, no fourth: (1) `border` hairline, the default for almost everything; (2) `shadow-xs` + single-token border for outline buttons and embedded cards; (3) `shadow-floating`, reserved for popovers and popups that escape the editor surface; toasts and bottom-right notification cards use its notice form (`--notice-surface`, `--notice-border`, `shadow-notice`) so they read over chat, editor and terminal. Needing more than floating usually means you want the focus `ring`.

## Components

- Use the primitives in `src/renderer/src/components/ui/` before anything custom. Never reimplement headless behavior; extend the existing wrapper. Keep `data-slot` on roots, merge with `cn()` passing caller `className` last, and use CVA for multiple variants ([conventions](./styleguide/components.md#primitive-conventions)).
- **Buttons:** `default` = the single affirmative action; `secondary` next to it; `outline` for toolbar/standalone; `ghost` for icon buttons and row triggers; `link` inline in prose; `destructive` never for Cancel. Use `ghost-inset` for controls inside clipped scroll regions: its focus ring stays inside the target and only colors animate. Match the size to the row height.
- **Picking a primitive:** `Tooltip` (icon labels), `HoverCard` (rich preview), `DropdownMenu` (click menu), `ContextMenu` (right-click), `Popover` (click-revealed form/picker), `Dialog` (blocking decision only), `Sheet` (edge panel), `Select` (known list), `Command` in `Popover` (search), `repo-multi-combobox` pattern (searchable multi-select), `sonner` (transient confirmation), inline text + `Badge` (persistent status). Don't style one primitive to act like another ([table](./styleguide/components.md#picking-the-right-primitive)).
- Every dialog asking the user to trust, approve, run, or remove code (including plugin provenance/approval) uses `DialogContent surface="security"` so plugin themes can't restyle it; add `scrollable` when the whole dialog scrolls. Trust decisions outside a dialog (agent approval card, certificate override) go in `SecuritySurface`.
- Above a modal, older toasts sit behind its backdrop, dimmed and inert. Pressing one, or a new toast arriving, brings toasts forward; then close and actions work and the modal stays open with focus and unsaved input intact. Running a navigating action from there is an escape hatch and is tracked (`toast_action_over_modal`).
- **Tooltips** only name controls: never for visibly labeled controls, interactive content, or critical messages (those go inline). Use the app-root `TooltipProvider`, `<TooltipTrigger asChild>`, and `side="top" sideOffset={4}` by default ([spec](./styleguide/components.md#tooltips)).
- **Icons:** `lucide-react` only, default `size-4`, default stroke, color inherited from text. Loading is `<Loader2 className="size-4 animate-spin" />` ([spec](./styleguide/components.md#icons)). Pih brand marks come from `resources/logo.svg` / `docs/assets/pih-mark.svg`; never import third-party brand artwork (including Google/Gemini/Anthropic/Claude art from Prism) into Pih UI.
- **Shortcut chips:** always `<ShortcutKeyCombo />` (or `<DropdownMenuShortcut>` in menus), never a one-off `<kbd>` or keys baked into label strings. The label MUST match the platform's actual binding. Never on Cancel, Dismiss, or `link` actions ([spec](./styleguide/components.md#keyboard-shortcut-chips)).
- **Forms:** follow `settings/SettingsFormControls.tsx`; errors via `aria-invalid`, never a hand-painted ring ([spec](./styleguide/components.md#form-anatomy)).
- **Scrollbars:** use `.scrollbar-sleek`, `.scrollbar-editor`, or `.worktree-sidebar-scrollbar` (sidebar only); don't write a fourth ([spec](./styleguide/components.md#scrollbars)).
- **Shell cards (P3/P4/P6, landed):** structured shell command cards are one shared primitive (`components/native-chat/composer/controls/shell-card`, re-exported via `NativeChatShellResultRow`). Command, status/exit code, duration, clamped log, copy/cancel/dismiss, and Open/Switch terminal live in one card. Composer results and timeline command rows render it; Open/Switch terminal uses the terminal-on-demand entry points. Never build a second shell-result implementation or claim success without exit data.
- **Composer optics (always on):** the context vial is a slim test tube in the composer toolbar whose popover holds the breakdown and Compact; the cut-crystal / starfield thinking slider lives in the model picker footer (the toolbar only names model and level once); the composer card carries the machined top edge, specular rim and focus glow; smooth caret is on. Consume P1/P2 tokens and primitives; do not port Prism host selectors or brand glyphs.

## Motion and optical details

Springy but restrained; everything is CSS or a tiny compositor-only primitive, never a runtime animation library. Full motion spec: [components.md → Motion](./styleguide/components.md#motion).

- **Tokens (on `main`):** `--motion-duration-fast` (120ms), `--motion-duration-base` (180ms), `--motion-duration-slow` (280ms); `--motion-ease-out`, `--motion-ease-in-out`, `--motion-ease-spring-soft`, `--motion-ease-spring-pop`.
- **Primitives (on `main`):** `SlidingIndicator`, `Pressable` / `pressableClasses`, `RollingCount`, `Skeleton`, `SelectionBar`, `SpringCollapse`, `useListReorderTransition` under `components/ui/motion/`.
- **P2 motion contract (landed on `main`; full Prism defaults in 2.1):** damped-spring solver and presets (`snappy`, `micro`, `indicator`, `default`, `gentle`, `bouncy`) in `lib/motion/spring.ts`; motion and ambient tiers `off` / `subtle` / `standard` / `ultra` with document attributes and `useMotionTier`; ambient ripple/aura engine in `components/ambient/` (default `ultra` with the full Prism palette, opt-out tiers); stream-fade primitive (not used for transcripts — see Streaming below); default-on smooth caret; all reduced-motion, reduce-effects, offscreen-pause and dispose aware. Prefer the P2 helpers for springs, ambient, stream fade, and caret instead of writing local copies. No `framer-motion` or other new dependency.
- **Rules:** animate `transform`/`opacity` only, keep controls under 320ms, never animate keyboard highlighters, no hover bounce on list rows, no persistent rainbow chrome. Every animation carries `motion-reduce:`; under reduced motion the final state is shown and movement is off. Ambient canvases pause offscreen/hidden and release backing stores.
- **Pixel companions (on by default):** Pi's companion perches on the top edge of the chat dock (`CompanionPerchAnchor`), at 2px cells — where you work with Pi, not floating over app chrome. Opt out in Settings → Companions; click-through; respects reduced motion. Only Pih-original or provenance-audited art may ship (Prism-derived pixel rig recorded in `PRISM_ORIGIN.md`).
- **Ambient glyph field:** lives on landing, onboarding and empty split-pane landings — the moments with nothing to read. Never mount it behind working surfaces (chat transcript, settings, workspace chrome).

### Streaming replies

- Output pacing, follow-to-end scrolling and streaming disclosures keep Orca's design: the reveal steps on main's 60 ms arrivals (each smoothed over 350 ms), a following transcript pins straight to the end, and reasoning/tool disclosures use the plain `Collapsible` height animation. Do not add springs, glides or transforms to these: under real model streams they made the transcript shake.
- New words fade through their own spans with a continuous color transition. Never fade text in discrete opacity buckets, and never re-fade text that is already on screen when markdown changes shape.
- Measure any change with `node config/scripts/design-qa/cdp-hidden-screenshots.mjs --only stream-probe,stream-probe-bot` (frame gaps, per-frame growth, re-created text, visual jumps and reversals), and confirm on a real model before shipping.

### Material hierarchy (where Prism optics go)

Optics are always on; themes only change palette. What changes is _where_ each material appears — see `assets/themes/prism-optics.css`:

1. **Working chrome** (shell, sidebars, panes, tab strips, settings pages, right sidebar) is calm and flat: solid fills and hairlines, no gradients behind text you read all day. Active markers get a single light edge.
2. **Raised objects** (cards, bubbles, code, shell cards, composer) get one quiet light edge: the 1px top highlight (`.pih-light-edge`) and a specular rim (`.pih-rim`, a top-edge highlight that fades to the corners, tinted by the theme). No facet washes, no bottom darkening.
3. **Floating objects** (popovers, menus, palette, dialogs, sheets, the session-tree panel) get real glass: tint, backdrop blur, top sheen, soft depth.
4. **Focal instruments** (effort slider, context vial, active indicators, composer focus) carry the cut-crystal and glow vocabulary. That is where Prism's character lives.

Adding a new surface: pick its tier first. Never stack recipes (facet + sheen + inner light + rim) on one element.

## UX rules

These apply to every UI change. Rationale: [ux-rules.md](./styleguide/ux-rules.md). Reviewing a screen: [ux-review-rubric.md](./styleguide/ux-review-rubric.md).

- **UI copy must not overclaim.** Never imply the app took an action, made a decision, or observed a fact without real state or result data. Use neutral process language while pending; reserve result verbs ("skipped", "protected", "found", "verified", "deleted") for actual results. Copy is typo-free, concise, specific, and free of filler ("please", "simply", "just"). Follow the voice rules above: Pi is the agent, Pih is the product, Shell cards are not Terminal.
- **Match in-flight feedback to duration:** 0–100 ms none; 100 ms–1 s disabled only; 1–3 s disabled + spinner or label swap; 3 s+ or multi-step stage labels/progress. Pre-reserve space for label/icon swaps (`width`, not `min-width`). Bind disabled immediately; defer visible loading ~200 ms so local stays clean and SSH gets feedback.
- **Match siblings:** adjacent components in the same flow share icons, shortcut conventions, and submit semantics. Diverge only for a real role difference, or fix both. With no sibling, match the surrounding chrome.
- **Fold arrows lead section headings:** a heading that folds puts its chevron before the title (down while open, right while folded), so every arrow sits in one column whatever the title's length; titles of headings that don't fold line up with the folding ones. Only a full-width accordion row with trailing controls puts its chevron at the far end.
- **Keep the back-out path quiet:** Cancel, Dismiss, Close, and Discard are not destructive: ghost, no color, no shortcut chip, no animated affordance. Esc still works.
- Primary action obvious; common workflows in 1–2 actions; default focus on the likely field or primary action; Enter submits it, Esc backs out.
- Respect reduced motion per element: `motion-reduce:` for movement, still-but-working states for spinners (`LoadingSpinner`), and `motionSafeScrollBehavior()` for scripted scrolls.
- Missing data shows a direct action to acquire it. Toasts for transient results; inline persistent errors when the user must read, retry, copy, or act.
- **Hierarchy evidence:** landing/new-tab/onboarding lead with Pi; secondary surfaces stay expandable; terminal actions stay explicit and secondary; no removed-agent names or default-agent pickers.

## Cross-platform

Every UI change must hold up on macOS, Linux, and Windows, in light and dark mode.

- Never hardcode `e.metaKey`: choose `metaKey` on Mac and `ctrlKey` elsewhere via `navigator.userAgent.includes('Mac')`. Menu accelerators use `CmdOrCtrl`.
- Labels show `⌘` / `⇧` on Mac and `Ctrl+` / `Shift+` elsewhere, matching the actual binding.
- On Mac, keep hit targets out of the traffic-light gutter (`titlebar-traffic-light-pad`).
- Loading, focus, and animation must hold up under 50–200 ms of SSH latency; verify under simulated latency or real SSH, not local only.

## When this guide is silent

If you have a UI question this doc doesn't answer:

1. Look at adjacent code in `src/renderer/src/components/` for the closest sibling, and follow its lead.
2. Check `src/renderer/src/components/ui/` for a primitive that already encodes the pattern.
3. If it's a token question, `main.css` is canonical — use what's there, or add a new one in both light and dark. If it's an optical material question, use the `--pih-*` tokens in `assets/themes/prism-optics.css`.
4. If none of those resolve it, ask the user before inventing.
