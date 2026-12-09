# Pi Desktop — Visual & Motion Design System

> **Aesthetic Ethos: *Vernier & Folio*** — an optical precision instrument paired with an architectural drafting desk for thought, branching exploration, and live code.

This specification is the single source of truth for Phase 1 and Phase 2 frontend implementation. Every visual token, layout constant, and kinetic primitive defined here is implemented directly in:
- [`packages/desktop/src/styles/tokens.css`](../packages/desktop/src/styles/tokens.css)
- [`packages/desktop/src/styles/motion.css`](../packages/desktop/src/styles/motion.css)
- Interactive reference specimen: [`docs/design-specimen.html`](./design-specimen.html)

---

## 1. Aesthetic Philosophy & Spatial Architecture

### 1.1 First-Principles Rejection of Generic AI Chat Clones
Pi is not a stateless chatbot; it is an autonomous coding agent with a branching **Session Tree**, live **mid-flight steering (`steer`)**, **queued follow-ups (`follow_up`)**, real-time **thinking traces**, surgical **tool execution (`read`, `edit`, `write`, `bash`)**, **turn-level code diffs**, and **Extension UI controls**.

Accordingly, Pi Desktop explicitly rejects:
- Cold blue-slate dark modes (`#0f172a`) and neon purple/indigo AI gradients.
- Floating chat bubbles that waste horizontal measure and blur author vs. tool telemetry.
- Monotonous 3-column shells where branching history and diffs are buried in cramped afterthought drawers.
- Frantic spinners, rainbow glows, or bounce-heavy animations that induce visual fatigue across an 8-hour workday.

Instead, Pi Desktop is designed around four structural pillars:
1. **Calm Architectural Substrate (92% Neutral Rule)**: Over 90% of the viewport is warm anodized graphite (Dark) or archival drafting paper (Light) structured by crisp `1px` hairlines and subtle optical top-edge catchlights (`inset 0 1px 0`).
2. **Four Distinct Typographic Voices**: Human intent, model reasoning, live tool telemetry, and assistant prose each occupy a distinct visual plane so the eye can scan a 40-turn session instantaneously.
3. **Peripheral-Vision State Choreography**: Every Pi runtime state has an unmistakable, restrained optical & kinetic signature readable in peripheral vision without demanding active focus.
4. **First-Class Spatial Planes for Branching & Code Time**: The **Session Tree** (left rail) and **Code Timeline / Diff Review** (right rail) frame the central reading canvas like drafting instruments that glide open on demand.

### 1.2 Spatial Topology & Frameless macOS Integration

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ● ● ●  [Tree][Diff]  pi-desktop / feat/rpc-daemon   (● Streaming · 4.2s)  [Model·high] [⌘K] │  40px (--surface-0, drag)
├──────────────────┬───────────────────────────────────────────┬───────────────┤
│ SESSION TREE     │  PRIMARY DRAFTING CANVAS (--surface-1)    │ CODE TIMELINE │
│ 256px (--surf-0) │  max-width: 760px centered optical column │ 368px (--s-0) │
│                  │                                           │               │
│  ● T01 init      │  T03 · 14:18                              │  [T01][T02]   │
│  ├──○ alt: wal   │  ┃ User Prompt Anchor (--surface-2)       │  [T03*][All]  │
│  ● T02 schema    │  │ Thinking Trace (collapsible rail)      │               │
│  ● T03 rpc*      │  ┌─ EDIT packages/daemon/src/rpc.ts ────┐ │  rpc.ts +24-6 │
│                  │  └─ BASH pnpm test · 0 · 312ms ─────────┘ │  [unified diff│
│                  │  Assistant Markdown Prose (on canvas)     │   + comment   │
│                  │  ┌─ EXTENSION UI: Confirm Migration ────┐ │   → steer]    │
│                  │  └──────────────────────────────────────┘ │               │
│                  │ ╔═══════════════════════════════════════╗ │               │
│                  │ ║ FLOATING COMPOSER (Normal/Steer/Queue)║ │               │
│                  │ ╚═══════════════════════════════════════╝ │               │
└──────────────────┴───────────────────────────────────────────┴───────────────┘
```

#### Structural Constants
| Dimension | Token | Value | Notes |
| --- | --- | --- | --- |
| Frameless Titlebar Height | `--titlebar-height` | `40px` | Uses `.pi-drag-region` (`-webkit-app-region: drag`); interactive controls use `.pi-no-drag`. |
| macOS Traffic-Light Clearance | `--traffic-light-clearance` | `76px` | Left padding on titlebar for native window controls (`hiddenInset`). |
| Session Tree Rail | `--rail-tree-width` | `256px` | Collapsible (`0px` collapsed); resizable `220px–340px`. |
| Code Timeline & Diff Rail | `--rail-diff-width` | `368px` | Collapsible; resizable `320px–540px`; widens smoothly to `520px` in Split Diff mode. |
| Center Canvas Measure | `--canvas-measure` | `760px` | Optimal centered drafting column with `24px–32px` side gutters. |
| Prose Reading Measure | `--prose-measure` | `68ch` | Classic monograph line length for fatigue-free long-form reading. |
| Floating Composer Dock | `--composer-max-width` | `760px` | Floats `16px` off bottom edge over `--surface-canvas-fade` gradient mask. |

#### Responsive Collapse Rules
- **`≥ 1360px`**: Both rails can remain docked open simultaneously while preserving full `760px` center measure.
- **`1080px – 1359px`**: Opening one rail keeps center comfortable (`≥ 640px`); opening both rails automatically narrows rails to `224px` / `320px`.
- **`< 1080px`**: Rails transition into elevated floating slide-over drawers (`--shadow-lg`, `--z-rail`) over a soft scrim so the conversation canvas never compresses below `520px`.

---

## 2. Color System & Semantic Token Architecture

Both themes are engineered as **co-equal first-class palettes** — never an inverted afterthought. Every readable foreground ink is verified to meet or exceed **WCAG AA (≥ 4.5:1)** on its target surface, with primary prose exceeding **15:1 (AAA)**.

Theme activation: set `data-theme="dark"` or `data-theme="light"` on `<html>`. When omitted, `:root` defaults to Dark and automatically respects `@media (prefers-color-scheme: light)`.

### 2.1 Five-Step Surface Elevation Hierarchy
Elevation is communicated primarily through **calibrated lightness shifts + `1px` hairline borders + subtle top inner catchlights** (`--border-highlight`), minimizing heavy drop shadows.

| Step | Token | Obsidian Studio Dark | Atelier Paper Light | Role |
| --- | --- | --- | --- | --- |
| **0** | `--surface-0` | `#111110` | `#EDEAE3` | Recessed chrome: frameless titlebar, spatial rails, terminal output wells |
| **1** | `--surface-1` | `#161614` | `#F7F5F0` | Primary drafting canvas & assistant prose reading desk |
| **2** | `--surface-2` | `#1D1C1A` | `#FDFCFA` | Raised instruments: tool cards, user prompt anchor, composer dock, diff cards |
| **3** | `--surface-3` | `#262522` | `#FFFFFF` | Elevated interactive states: hover pills, active tabs, command palette, popovers |
| **4** | `--surface-4` | `#312F2B` | `#E3DFD6` | Pressed states, drag targets, tooltips, recessed active tracks |

### 2.2 Four-Step Ink Hierarchy

| Level | Token | Dark | Light | Contrast on `--surface-1` | Role |
| --- | --- | --- | --- | --- | --- |
| **1** | `--ink-primary` | `#EFECE6` | `#1B1A17` | Dark `15.1:1` / Light `16.0:1` | Headings, prose body, prompt text, primary code |
| **2** | `--ink-secondary` | `#B4AFA5` | `#534F46` | Dark `8.1:1` / Light `7.5:1` | Tool arguments, thinking body, rail labels, descriptions |
| **3** | `--ink-tertiary` | `#8D887E` | `#716C62` | Dark `5.1:1` / Light `4.8:1` | Timestamps, section caps, collapsed summaries, durations |
| **4** | `--ink-muted` | `#656159` | `#989286` | Decorative / non-body | Diff line numbers, disabled states, structural rules |
| **Inv** | `--ink-inverse` | `#141311` | `#FDFCFA` | `> 7:1` on signal fills | Text/icons placed on solid accent or signal buttons |

### 2.3 Hairline & Optical Catchlight Borders

| Token | Dark | Light | Role |
| --- | --- | --- | --- |
| `--border-hairline` | `rgba(239,236,230, 0.065)` | `rgba(27,26,23, 0.075)` | Internal dividers, turn separators, diff gutter rules |
| `--border-subtle` | `rgba(239,236,230, 0.11)` | `rgba(27,26,23, 0.13)` | Default card borders, rails, buttons, pills |
| `--border-strong` | `rgba(239,236,230, 0.19)` | `rgba(27,26,23, 0.22)` | Hover borders, active tree edges, input borders |
| `--border-highlight` | `rgba(255,252,245, 0.055)` | `rgba(255,255,255, 0.85)` | `inset 0 1px 0` top optical catchlight on `--surface-2`/`3` |
| `--border-focus` | `#DF9A57` | `#B3621E` | Keyboard `:focus-visible` ring (`--ring-focus`) |

### 2.4 Semantic Optical Signal Palette
Color is strictly rationed. Every pigment maps to an exact operational meaning in Pi:

| Signal Family | Base Token (Dark / Light) | Readable Ink Token (Dark / Light) | Assigned Pi Semantics |
| --- | --- | --- | --- |
| **Burnished Brass** | `--signal-accent`<br>`#DF9A57` / `#B3621E` | `--signal-accent-ink`<br>`#EBB37A` / `#964F13` | Primary focus, active Session Tree path, user prompt hairline, primary CTA |
| **Mineral Slate-Cobalt** | `--signal-thinking`<br>`#8BA3C7` / `#4A658A` | `--signal-thinking-ink`<br>`#A7BCDB` / `#385073` | Thinking/reasoning trace, thinking-level badge, auto-compacting state |
| **Oxidized Verdigris** | `--signal-live`<br>`#5BB5A2` / `#1F7A68` | `--signal-live-ink`<br>`#7ACAB9` / `#166152` | Active stream caret, running tools (`read`/`edit`/`write`/`bash`), `!bash` shell mode |
| **Signal Vermilion** | `--signal-steer`<br>`#E87A5D` / `#C84B2A` | `--signal-steer-ink`<br>`#F29B83` / `#A83A1D` | Mid-flight **`steer`** interrupt composer mode, steer marker, diff comment-to-steer |
| **Warm Ochre** | `--signal-queue`<br>`#D8AE5E` / `#9E7116` | `--signal-queue-ink`<br>`#E6C37E` / `#7F590D` | **`follow_up`** queued prompts, Extension UI approval/confirm banners, retry countdown |
| **Botanical Sage** | `--signal-add`<br>`#63B37B` / `#267340` | `--signal-add-ink`<br>`#84CC9A` / `#1C5C32` | Diff additions, passing tests, exit code `0`, completed checks |
| **Cinnabar Ink** | `--signal-del`<br>`#DF6C6C` / `#BD3636` | `--signal-del-ink`<br>`#EF9090` / `#9B2828` | Diff deletions, tool errors, non-zero exit codes, destructive confirms |
| **Hunk Slate** | `--signal-hunk-bg` | `--signal-hunk-ink`<br>`#97AECE` / `#3E587C` | Unified/split diff `@@ -a,b +c,d @@` hunk separators |

Each signal family also provides `-tint` (8%–13% background wash) and `-border` (24%–40% structural outline) tokens in `tokens.css`.

---

## 3. Typography Scale, Voices & Optical Pairing

### 3.1 Font Stacks
- **UI & Prose (`--font-sans`)**: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Helvetica Neue", system-ui, sans-serif`
- **Display Headers (`--font-display`)**: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Helvetica Neue", system-ui, sans-serif`
- **Code, Diffs & Telemetry (`--font-mono`)**: `"SF Mono", "JetBrains Mono", "Berkeley Mono", ui-monospace, Menlo, Monaco, "Cascadia Code", monospace`

### 3.2 Calibrated Scale

| Token | Size | Line Height | Tracking | Usage |
| --- | --- | --- | --- | --- |
| `--text-2xs` | `10.5px` | `1.3` | `+0.08em` (caps) | Keycaps, tool verb badges (`EDIT`), diff line gutters, section overlines |
| `--text-xs` | `11.5px` | `1.4` | `0em` | Titlebar pills, tool card headers, timestamps, turn footer stats |
| `--text-sm` | `12.75px` | `1.5` | `0em` | Thinking trace body, tree node labels, secondary descriptions |
| `--text-code` | `12.5px` | `1.56` | `0em` | Code blocks, diffs, bash output, inline file paths (`tabular-nums`) |
| `--text-base` | `14px` | `1.64` | `-0.005em` | Primary assistant markdown prose (`max-width: 68ch`) |
| `--text-md` | `15.5px` | `1.45` | `-0.01em` | User prompt primary text, markdown `H3` |
| `--text-lg` | `18px` | `1.3` | `-0.02em` | Markdown `H2`, dialog & modal titles |
| `--text-xl` | `22px` | `1.22` | `-0.02em` | Markdown `H1`, empty-session workspace greeting |

### 3.3 The Four Distinct Voices in a Pi Turn
1. **Human Intent (User Prompt)**: `--text-md` / `--ink-primary` / `--weight-medium` on a `--surface-2` card anchored by a `2px` `--signal-accent` left edge. Reads as decisive architectural direction.
2. **Model Reasoning (Thinking Trace)**: `--text-sm` / `--ink-secondary` indented beside a `2px` `--signal-thinking` vertical rail. Step markers (`01`, `02`) in `--font-mono` `--ink-tertiary`. Quiet, analytical, effortless to skim or collapse.
3. **Live Tool Telemetry (`read`/`edit`/`write`/`bash`)**: `--font-mono` `--text-xs` header strips with strict `font-variant-numeric: tabular-nums` (`.pi-tabular`) for durations (`84ms`), line ranges (`L12–L94`), diff counts (`+24 −6`), and exit codes so live counters never jitter horizontally.
4. **Assistant Prose & Output**: `--text-base` (`14px` / `1.64`) directly on `--surface-1` with **no surrounding box**. Headings tighten tracking (`--tracking-tight`), inline `code` sits in subtle `--surface-2` hairline pills, and code blocks use `--surface-0` wells with top language/copy bar.

---

## 4. Spacing, Radius, Elevation & Optical Alignment

### 4.1 Spacing & Rhythm
Base unit is `4px` (`--space-1`) with surgical half-steps (`--space-0_5: 2px`, `--space-1_5: 6px`, `--space-2_5: 10px`, `--space-3_5: 14px`):
- **Between distinct turns**: `28px` (`--space-7`) separated by a subtle `--border-hairline` ledger rule.
- **Within a turn (blocks: thinking → tool stack → prose)**: `12px` (`--space-3`).
- **Between stacked tool cards**: `6px` (`--space-1_5`) so multi-tool bursts read as a unified instrument cluster.
- **Inside cards**: `10px 12px` for compact tool headers; `14px 16px` for prompts, extension controls, and composer interior.

### 4.2 Architectural Radius Ladder
Sharp enough to feel like precision hardware, soft enough to feel native on macOS:
- `4px` (`--radius-xs`): Keycaps (`.pi-kbd`), verb micro-badges, inline code.
- `6px` (`--radius-sm`): Compact buttons, file attachment chips, model/thinking pills.
- `9px` (`--radius-md`): Tool execution cards, extension UI cards, diff cards, popovers.
- `12px` (`--radius-lg`): Floating composer dock, dialogs.
- `9999px` (`--radius-full`): Status beacons, toggle dots, live telemetry pill.

### 4.3 Optical Alignment Rules
- **Icon-to-text alignment**: Use `14px`–`15px` stroke icons (`stroke-width: 1.65`, rounded caps/joins) aligned optically via `flex` centering; nudged `0.5px` where needed against uppercase micro-badges.
- **Concentric corner nesting**: When a pill/button (`--radius-sm: 6px`) sits inside a container with `6px` padding, the outer container uses `--radius-lg: 12px` (`outerRadius = innerRadius + padding`).
- **Diff gutter stability**: Line-number columns reserve fixed `ch` widths (`3.5ch` old + `3.5ch` new + `1.5ch` sign) with `tabular-nums` and `user-select: none` so copying code from a diff never copies line numbers.

---

## 5. Component Anatomy & State Specifications

### 5.1 Unified Frameless Top Bar
- **Height**: `40px`, `--surface-0`, bottom border `1px solid var(--border-hairline)`.
- **Left zone** (`padding-left: 76px`):
  - Two icon toggle buttons for **Session Tree** (`⌘[`) and **Code Timeline** (`⌘]`); active state uses `--surface-3` fill + `--ink-primary`.
  - **Workspace Breadcrumb**: `project-name` (`--ink-primary`, medium) `/` `git-branch` (`--font-mono`, `--ink-tertiary`, subtle git-branch glyph).
- **Center zone — Live Agent Telemetry Pill**:
  - Single-line capsule (`height: 26px`, `--radius-full`) displaying the current Pi runtime state with a `.pi-beacon` dot, concise label, and `tabular-nums` metric:

| Pi Runtime State | Signal Color | Beacon Behavior | Pill Label Example |
| --- | --- | --- | --- |
| `idle` | `--ink-muted` | Static hollow ring | `Ready` |
| `thinking` | `--signal-thinking` | Soft ambient pulse | `Thinking · high · 4.2s` |
| `streaming` | `--signal-live` | Live peripheral halo | `Streaming · 68 tok/s` |
| `tool_running` | `--signal-live` | Live peripheral halo | `Running edit · rpc.ts` |
| `steer_pending` | `--signal-steer` | Crisp double-beat halo | `Steering after tool…` |
| `follow_up_queued` | `--signal-queue` | Static solid dot | `1 follow-up queued` |
| `awaiting_ui` | `--signal-queue` | Slow breathing halo | `Awaiting confirmation` |
| `compacting` | `--signal-thinking` | `.pi-compact-bar` | `Compacting context…` |
| `retrying` | `--signal-queue` | Countdown tick | `Retrying in 4s (2/3)` |
| `error` | `--signal-del` | Solid dot + subtle tint | `Tool failed · retry` |
| `completed` | `--signal-add` | Brief settle flash → fades to Ready | `Done · 11.4s` |

- **Right zone**:
  - **Model + Thinking-Level Instrument Pill**: Split optical control `[claude-opus-4-6 | high]` with `--signal-thinking-ink` dot on the thinking segment; clicking opens quick model/effort popover (`⇧Tab` cycles effort).
  - **Context Micro-Gauge**: `44px × 4px` precision track (`--surface-4` fill, `--signal-accent` bar shifting to `--signal-queue` at `>75%` and `--signal-del` at `>90%`), tooltip shows exact `42.8k / 200k (21%)` + `/compact` action.
  - **Theme Toggle** & **Command Palette Trigger** (`⌘K`).

### 5.2 Conversation Turn Anatomy
Turns sit inside the centered `760px` column on `--surface-1`.

1. **Turn Ledger Header**: Hairline-flanked subtle meta row: `T04` (mono, `--ink-tertiary`) · `14:22` · branch pill (only shown if turn is a fork origin).
2. **User Prompt Anchor**:
   - Container: `--surface-2`, `1px solid var(--border-subtle)`, `border-left: 2px solid var(--signal-accent)`, `--radius-md`, padding `12px 16px`.
   - If the turn originated from a mid-flight **Steer**, left border becomes `--signal-steer` with a micro `STEERED` badge in `--signal-steer-tint`.
   - If `!bash` direct shell turn, left border becomes `--signal-live` with a `SHELL` badge and mono command display.
   - Attached files/images appear below prompt text as compact `--surface-3` pills (`filename.png · 142KB`).
3. **Collapsible Thinking Trace**:
   - Header button (`height: 28px`): `[phase dot]` `Thought for 4.2s` (or live `Thinking · 4.2s` with `.pi-thinking-text-active`) + collapsed 1-line summary preview + chevron.
   - Body (`.pi-collapsible`): Left `2px` vertical rail (`.pi-thinking-rail-active` while streaming, static `--signal-thinking-border` when settled), `padding-left: 14px`, `--text-sm` `--ink-secondary`, subtle numbered reasoning steps (`01`, `02`).
   - Behavior: Auto-expands subtly or shows live 3-line rolling viewport while thinking (user-configurable), then auto-collapses smoothly when prose streaming begins unless pinned open by the user.
4. **Inline Tool Execution Cards (`read`, `edit`, `write`, `bash`)**:
   - Container: `--surface-2`, `1px solid var(--border-subtle)`, `--radius-md`, overflow hidden.
   - When `running`: A `2px` `.pi-tool-track` vernier sweep runs flush along the bottom edge of the header; duration ticks live (`tabular-nums`).
   - Header (`height: 34px`, `padding: 0 10px`, `gap: 8px`):
     - Status glyph (`●` live verdigris / `✓` sage / `✕` cinnabar).
     - Verb micro-badge (`--text-2xs`, uppercase mono, `padding: 2px 6px`, `--radius-xs`):
       - `READ`: `--surface-3` / `--ink-secondary`
       - `EDIT` / `WRITE`: `--signal-accent-tint` / `--signal-accent-ink`
       - `BASH`: `--signal-live-tint` / `--signal-live-ink`
     - Target path or command (`--font-mono`, `--text-xs`, `--ink-primary`, middle-truncated if long).
     - Right cluster: diff stat (`+18` sage, `−4` cinnabar) or `exit 0`, duration (`84ms`, `--ink-tertiary`), chevron.
   - Expanded body:
     - **`read`**: Recessed `--surface-0` code snippet with line range header (`L42–L88`) and copy/open-in-editor action.
     - **`edit` / `write`**: Crisp unified diff table with line-number gutters, `--signal-add-tint` / `--signal-del-tint` line washes, `--signal-hunk-bg` hunk rows, and hover-revealed **`Steer`** button on every line.
     - **`bash`**: Recessed `--surface-0` terminal stream well with live tail scroll, ANSI-mapped mineral palette, and exit code chip.
5. **Streamed Assistant Markdown**:
   - Rendered directly on `--surface-1` (`.pi-prose`).
   - Active stream ends with `.pi-stream-caret` (`2px × 1.08em` verdigris beam).
   - Code blocks use `--surface-0` container, `1px solid var(--border-subtle)`, `--radius-md`, `30px` header bar showing language + optional filename + `Copy` button.
6. **Completed Turn Footer Chip**:
   - Quiet `28px` strip separated by `1px solid var(--border-hairline)` at bottom of turn:
   - Left: `4 tools · 2 files · +48 −12 · 11.4s · 3.2k tok` (`--font-mono`, `--text-xs`, `--ink-tertiary`, `tabular-nums`).
   - Right (reveal stronger on turn hover): `[Inspect Diff]` `[Fork from here]` `[Copy]`.

### 5.3 Floating Ergonomic Composer Dock
Anchored at the bottom of the center canvas (`max-width: 760px`, `margin: 0 auto 16px`), elevated with `--shadow-composer`, `--surface-2`, `--radius-lg`.

#### Four Distinct Operational Modes
The composer never leaves the user wondering what hitting `Enter` will do while Pi is busy:

| Mode | Border & Top Accent | Left Mode Pill | Input Treatment | Submit Action |
| --- | --- | --- | --- | --- |
| **Normal (`idle`)** | `--border-subtle` (`--border-focus` on focus) | None (clean calm) | `--font-sans` prompt placeholder (`Ask Pi, type / for commands, ! for shell…`) | Solid brass pill `Send ⏎` |
| **Steer (`steer`)** | `--signal-steer-border` + `.pi-steer-sweep` top hairline + `3%` vermilion wash | Vermilion badge `STEER · interrupts after tool` | Warm prompt with interrupt hint (`Redirect Pi mid-flight…`) | Solid vermilion pill `Steer now ⏎` |
| **Follow-up (`follow_up`)** | `--signal-queue-border` | Ochre badge `QUEUE · runs after turn` | Displays compact **Queued Stack** cards docked seamlessly above input with `[Promote → Steer]` and `[×]` actions | Solid ochre pill `Queue ⏎` |
| **Shell (`!bash`)** | `--signal-live-border` | Verdigris badge `SHELL · local cwd` | Switches input to `--font-mono` with leading `❯` prompt glyph | Solid verdigris pill `Run ⏎` |

#### Composer Sub-elements
- **Attachment Tray**: Appears above textarea when files/images are dropped or pasted; compact thumbnail/icon pills with size and `×` remove.
- **Slash Command Popover (`/`)**: Anchored above composer (`--surface-3`, `--shadow-md`, `.pi-anim-popover`), keyboard navigable (`↑/↓`, `⏎`), showing command name, args, and source (`builtin` / `skill` / `extension`).
- **Footer Utility Bar** (`height: 34px`, separated by `--border-hairline`):
  - Left: Attachment icon, Mode switcher segmented pill (`Steer` / `Queue` when agent is running; `!bash` toggle), `/commands` trigger.
  - Right: Context/effort quick indicator + Primary submit button + `Abort ⎋` button when running.

### 5.4 Interactive Session Tree Visual Grammar
Pi's JSONL session file is a **true tree**, not a linear list. The left rail (`256px`) renders this graph with SVG precision:

- **Coordinate Grid**: Fixed horizontal lane spacing (`18px` per branch column) and vertical node pitch (`44px` per node row).
- **Trunk & Fork Edges**: Smooth cubic Bézier SVG paths (`stroke-linecap: round`, `fill: none`):
  - **Active Lineage Path**: `1.75px` stroke in `--signal-accent` (burnished brass).
  - **Inactive Sibling Branches**: `1.25px` stroke in `--border-strong` (`opacity: 0.7`), brightening on hover.
- **Node Glyphs**:
  - **Active Lineage Node**: `8px` solid circle in `--signal-accent` with `2px` `--surface-0` cutout ring.
  - **Current Active Leaf**: `9px` circle with subtle `--signal-accent-tint` outer halo (pulses with `--signal-live` when streaming).
  - **Fork Origin Node**: `9px` rotated diamond or double-ring joint so branch points pop structurally.
  - **Inactive Node**: `7px` hollow ring (`--surface-0` fill, `1.5px` `--ink-tertiary` stroke).
  - **Compaction Boundary**: Subtle dashed horizontal tick across the trunk with `compact` micro-pill.
- **Inline Metadata**: 1-line truncated prompt title (`--text-xs`), turn ID (`T04`), optional branch label pill (`alt: sqlite-wal` in `--surface-3`), and tiny diff stat (`+24 −6`).
- **Hover Preview**: Hovering any non-active node for `180ms` reveals a floating `--surface-3` preview card (`.pi-anim-popover`) with full prompt text, timestamp, tool count, and `[Switch]` / `[Fork]` quick actions.

### 5.5 Code Timeline & Diff Review Rail
The right spatial rail (`368px`–`520px`) elevates code review to a first-class surface synchronized with turns:

- **Turn Scrubber Bar**: Horizontal segmented strip (`All`, `T01`, `T02`, `T03`, `T04*`) in `--font-mono` `--text-2xs`. Selecting a turn filters file diffs to that exact turn's mutations; `All` shows the cumulative session diff.
- **View Mode Controls**: Compact `Unified` / `Split` toggle + `Fold unchanged` toggle + total delta badge (`3 files · +72 −19`).
- **File Diff Cards**:
  - Collapsible `--surface-2` card per touched file with file status pill (`M` modified brass, `A` added sage, `D` deleted cinnabar), relative path, and `+N −M`.
  - **Semantic Hunk Folding**: Unchanged regions collapse into a clean `--signal-hunk-bg` bar (`@@ -42,8 +42,14 @@ · Expand 18 lines`).
  - **Inline Comment → Steer Affordance**: Hovering any diff line reveals a subtle `+` / vermilion steer icon in the gutter. Clicking opens a crisp inline micro-input right beneath that line (`Steer Pi about rpc.ts:54…`); submitting either sends a mid-flight **Steer** (if running) or injects structured file+line context into the composer.

### 5.6 Extension UI Native Controls
Pi extensions invoke interactive UI (`confirm`, `select`, `input`, `editor`, `widget`, `notify`). These MUST feel like precision native instrument modules — never raw browser `window.alert` modals:

| Primitive | Placement | Visual Anatomy & Keyboard Ergonomics |
| --- | --- | --- |
| **`confirm`** | Inline at bottom of active turn (high visibility) | `--surface-2` card with `1.5px` `--signal-queue-border` and `2px` top ochre accent line; concise title, rationale/preview block, primary button (`Approve ⏎`), secondary (`Deny ⎋`). |
| **`select`** | Inline card or centered sheet (if >6 items) | Filterable list with engraved number keycaps (`1`–`9`), `↑/↓` selection highlight (`--surface-3` + brass left tick), `⏎` confirms immediately. |
| **`input` / `editor`** | Inline card (`input`) or `--shadow-lg` modal (`editor`) | Monospace or prose field with validation hint, char/line count, `⌘⏎` submit, `⎋` cancel. |
| **`widget`** | Docked quiet strip above Composer or in Titlebar status drawer | Minimal hairline bar (`--surface-2`) honoring `--ink-secondary` + `tabular-nums`; extensions inherit design tokens automatically. |
| **`notify`** | Floating bottom-right toast stack (`--z-toast`, above composer) | `.pi-anim-toast`, `3px` left semantic signal bar (info/success/warn/error), auto-dismiss progress hairline, pause on hover. |

---

## 6. Motion & Micro-Feedback Choreography

### 6.1 Kinetic Principles (Grounded in Physical Weight & Calm)
1. **Asymmetric Deceleration**: Every entrance commits swiftly and settles calmly (`--ease-out-expo`). Exits are ~25% faster (`--ease-in-exit`) so departing UI never lingers in the way.
2. **Primary Action First, Secondary Follow-Through**: On card unfold, the container geometry expands first (`--dur-standard`), while inner content fades and settles `35ms` later — creating unmistakable tactile weight without sluggishness.
3. **Peripheral-Vision Calm**: Ambient running states (thinking, streaming, tool execution) use slow, low-amplitude harmonic cycles (`1350ms`–`2400ms`, `--ease-in-out-sine`) so users feel agent liveness effortlessly without distraction.
4. **GPU-Composited Channels Only**: Animate `transform`, `opacity`, `grid-template-rows`, `clip-path`, `stroke-dashoffset`, and subtle color/border transitions. Never animate `height`, `top`/`left`, or `box-shadow` blur radii in loops.

### 6.2 Choreography Specification Table

| Trigger / State | Visual & Kinetic Response | Duration | Curve | CSS Primitive |
| --- | --- | --- | --- | --- |
| Button / Pill press | Micro-compression `scale(0.982)` on pointer down; instant release | `75ms` | `--ease-out-expo` | `.pi-interactive` |
| Tool Card / Thinking unfold | Chevron rotates `0→90°`; `grid-template-rows: 0fr→1fr`; body fades + rises `3px` with `35ms` overlap delay | `210ms` | `--ease-spring-gentle` | `.pi-collapsible` |
| Spatial Rail open/close | Width & opacity glide smoothly with subtle `translateX` settle | `320ms` | `--ease-out-expo` | `.pi-rail-transition` |
| Thinking active | Slow optical sheen glides down left vertical mineral-slate rail + subtle header breath | `2400ms` loop | `--ease-in-out-sine` | `.pi-thinking-rail-active` |
| Prose streaming | Optical `2px` verdigris caret modulates opacity (`1 → 0.24`) and subtle `scaleY(0.88)` | `920ms` loop | `--ease-in-out-sine` | `.pi-stream-caret` |
| Tool executing | Precision `2px` verdigris vernier sweep travels across card header bottom rail | `1350ms` loop | `--ease-in-out-sine` | `.pi-tool-track` |
| Steer mode / commit | Composer border snaps to vermilion, micro scale settle (`0.988→1.006→1`), top-edge vermilion pulse sweep | `210ms` snap / `2100ms` sweep | `--ease-spring-snappy` | `.pi-anim-steer-commit`, `.pi-steer-sweep` |
| Follow-up item queued | Compact queued card enters upward (`translateY(6px) scale(0.985) → rest`) | `210ms` | `--ease-spring-snappy` | `.pi-anim-queue-item` |
| Extension UI arrives | Card rises `8px` with `0.992 → 1` settle and ochre rim highlight | `210ms` | `--ease-out-expo` | `.pi-anim-extension` |
| Session Tree branch switch | Active node overshoots slightly (`0.85→1.16→1`), brass path brightens, canvas cross-fades | `210ms` | `--ease-spring-snappy` | `@keyframes pi-node-focus` |
| Auto-compacting | Telemetry pill displays rhythmic horizontal compression bar | `1500ms` loop | `--ease-in-out-sine` | `.pi-compact-bar` |
| Popover / `/command` menu | Emerges `-4px` downward with `0.985 → 1` scale | `125ms` | `--ease-out-expo` | `.pi-anim-popover` |
| Theme Dark ↔ Light toggle | Temporary `.pi-theme-transitioning` on `<html>` cross-fades surfaces & inks (`220ms`), then removes class | `220ms` | `--ease-out-quart` | `.pi-theme-transitioning` |

### 6.3 Reduced-Motion Contract (`prefers-reduced-motion: reduce`)
Defined in `motion.css`:
- All ambient loops (`.pi-thinking-rail-active`, `.pi-stream-caret`, `.pi-tool-track`, `.pi-steer-sweep`, `.pi-beacon`, `.pi-compact-bar`) halt cleanly.
- All durations collapse to `1ms`.
- **Zero semantic information is lost**: every animated signal falls back to a crisp static equivalent (solid vermilion top rule for Steer, static verdigris bar for running tool, static soft halo ring for live beacon, steady beam caret).

---

## 7. Implementation Handoff Rules (Phase 1 & Phase 2 Workers)

1. **Import Order**: Load `tokens.css` first, then `motion.css`, before any component stylesheets:
   ```ts
   import "./styles/tokens.css";
   import "./styles/motion.css";
   ```
2. **Zero Hardcoded Colors or Curves**: Always reference `var(--surface-*)`, `var(--ink-*)`, `var(--signal-*)`, `var(--dur-*)`, and `var(--ease-*)`. Never write raw hex codes or ad-hoc `cubic-bezier` values inside components.
3. **Theme Persistence**: Apply `document.documentElement.dataset.theme = theme` (`"dark" | "light"`). To animate manual toggles smoothly, add `.pi-theme-transitioning` to `document.documentElement` and remove it after `240ms`.
4. **Numeric Stability**: Every live timer, token count, diff count, exit code, and line number MUST carry `.pi-tabular` (`font-variant-numeric: tabular-nums`).
5. **Reference Calibration**: Open [`docs/design-specimen.html`](./design-specimen.html) in a browser when implementing components to verify spacing, border weights, typography contrast, and interactive choreography against the canonical reference.
