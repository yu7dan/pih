# Pi Desktop — Design System Specification

> **North Stars: Orca (MIT) Pure Monochrome Chrome × Yanis Lebzar Tactile Spring Craft**

This document is the single authoritative design & motion specification for Wave 2 UI implementation. All tokens and primitives live in:
- [`packages/desktop/src/styles/tokens.css`](../packages/desktop/src/styles/tokens.css) — Exact Orca (MIT) light/dark tokens, Geist Variable font import, shell geometry, sleek scrollbars, and monochrome shimmer utilities
- [`packages/desktop/src/styles/motion.css`](../packages/desktop/src/styles/motion.css) — CSS fallback curves, keyframes, reduced-motion contract, and primitive stylesheet import
- [`packages/desktop/src/components/primitives/`](../packages/desktop/src/components/primitives/index.ts) — React 19 + `motion/react` + `lucide-react` tactile spring primitive kit

---

## 1. Aesthetic Mandate & Forbidden Patterns

Pi Desktop uses **quiet, pure neutral monochrome chrome** so the user's code, diffs, and reasoning stay front and center, paired with **calibrated spring physics** so every interaction feels physical, responsive, and unmistakable.

### Explicitly Forbidden (Zero Tolerance)
- **NO warm parchment, cream, sepia, or off-white backgrounds** (e.g. `#F7F5F0`, `#EDEAE3`, `#FDFCFA`) and **NO warm charcoal/brown dark surfaces** (`#111110`, `#161614`, `#1D1C1A`).
- **NO brass, yellow, orange, or brown primary buttons** (`#DF9A57`, `#B3621E`). Primary CTAs are pure monochrome (`--primary` / `--primary-foreground`: `#171717` on `#fafafa` in Light, `#ededed` on `#141414` in Dark).
- **NO loud colored badges, purple/blue AI gradients, or tinted cards** inside the chat canvas. Chat blocks derive quietly via `color-mix(in srgb, var(--foreground) N%, var(--background))`.
- **NO flat CSS snaps or linear jumps** on state transitions, disclosures, tabs, counters, or floating surfaces. Use `components/primitives` and `springs.ts`.
- **NO hardcoded hex values** in component CSS. Always reference Orca tokens from `tokens.css`.

---

## 2. Orca (MIT) Floating Workspace Frame Geometry

The window renders a recessed neutral chrome frame (`--shell-frame`) housing crisp floating workspace cards (`--background`, `--shell-card-radius`, `--shell-card-inset`) with native macOS traffic-light clearance.

| Constant | Token | Value | Usage |
| --- | --- | --- | --- |
| App Header Height | `--app-header-height` | `38px` | Frameless draggable top bar (`.pi-drag-region` / `.pi-no-drag`) |
| macOS Traffic-Light Clearance | `--traffic-light-clearance` | `78px` | Left inset in header for native window controls |
| Floating Card Radius | `--shell-card-radius` | `10px` | Workspace canvas & docked panel corner radius |
| Floating Card Inset | `--shell-card-inset` | `6px` | Outer frame margin between `--shell-frame` and cards |
| Sidebar Width | `--sidebar-width` | `264px` | Left workspace / session tree sidebar |
| Inspector Width | `--inspector-width` | `340px` | Right diff / timeline / inspector panel |
| Chat Measure | `--chat-content-max-width` | `46rem` (`736px`) | Centered conversation & composer column |
| Base Radius | `--radius` | `0.625rem` (`10px`) | Scale: `--radius-xs` (`4px`), `sm` (`6px`), `md` (`8px`), `lg` (`10px`), `xl` (`14px`), `2xl` (`18px`), `full` (`9999px`) |

### Typography
- **UI & Prose (`--font-sans`)**: `'Geist Variable', 'Geist', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif` (bundled locally via `@fontsource-variable/geist` in `tokens.css`).
- **Code, Diffs & Telemetry (`--font-mono`)**: `'SF Mono', SFMono-Regular, ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace`.
- **Numeric Stability**: Every live counter, duration, diff stat, line number, and token readout MUST use `.pi-tabular` (`font-variant-numeric: tabular-nums`) or `<OdometerNumber />`.
- **Icons**: `lucide-react` at `14px`–`16px` with `strokeWidth={1.5}`–`1.75` (never inconsistent inline SVGs).

---

## 3. Orca (MIT) Color Token System

Theme activation: `document.documentElement.dataset.theme = "light" | "dark"` (`.dark` class alias is also supported). Apply `.theme-transition-disabled` briefly if switching programmatically without animation.

### 3.1 Core Neutral Chrome

| Token | Light (`:root`, `[data-theme="light"]`) | Dark (`[data-theme="dark"]`, `.dark`) | Role |
| --- | --- | --- | --- |
| `--background` | `#ffffff` | `#0a0a0a` | Primary workspace & reading canvas |
| `--foreground` | `#0a0a0a` | `#f0f0f0` | Primary text & high-emphasis icons |
| `--shell-frame` | `#f5f5f5` | `#0f0f0f` | Outer window chrome behind floating cards |
| `--sidebar` | `#f5f5f5` | `#141414` | Left sidebar background |
| `--sidebar-elevated` | `#fafafa` | `#1b1b1b` | Elevated sidebar cards & search inputs |
| `--sidebar-foreground` | `#0a0a0a` | `#f0f0f0` | Sidebar primary text |
| `--sidebar-accent` | `#eaeaea` | `#242424` | Active/hovered sidebar item fill |
| `--sidebar-accent-foreground` | `#171717` | `#f5f5f5` | Active/hovered sidebar item ink |
| `--sidebar-border` | `#e5e5e5` | `rgb(255 255 255 / 0.07)` | Sidebar structural hairline |
| `--sidebar-section-divider` | `#d4d4d8` | `rgb(255 255 255 / 0.13)` | Sidebar group divider |
| `--card` / `--card-foreground` | `#ffffff` / `#0a0a0a` | `#141414` / `#f0f0f0` | Elevated cards, segmented thumbs, controls |
| `--popover` / `--popover-foreground` | `#ffffff` / `#0a0a0a` | `#171717` / `#f0f0f0` | Solid popover base |
| `--floating-surface` | `rgba(255, 255, 255, 0.88)` | `rgba(20, 20, 20, 0.86)` | Glassmorphic popovers & context menus (`blur(16px)`) |
| `--dialog-surface` | `rgba(255, 255, 255, 0.96)` | `rgba(20, 20, 20, 0.96)` | Modal dialogs & command palette |
| `--floating-border` | `rgb(0 0 0 / 0.12)` | `rgb(255 255 255 / 0.13)` | Floating surface outer hairline |
| `--menu-border` / `--menu-separator` | `rgb(0 0 0 / 0.08)` / `0.07` | `rgb(255 255 255 / 0.09)` / `0.08` | Menu outlines & internal rules |
| `--primary` / `--primary-foreground` | `#171717` / `#fafafa` | `#ededed` / `#141414` | Primary action fills, checked checkboxes |
| `--secondary` / `--secondary-foreground` | `#f5f5f5` / `#171717` | `#222222` / `#f0f0f0` | Secondary buttons & quiet pills |
| `--muted` / `--muted-foreground` | `#f5f5f5` / `#696969` | `#202020` / `#9e9e9e` | Segmented tracks, metadata, captions |
| `--accent` / `--accent-foreground` | `#f2f2f2` / `#171717` | `#2a2a2a` / `#f5f5f5` | Ghost button hover fills |
| `--border` / `--border-strong` | `#e5e5e5` / `#d4d4d4` | `rgb(255 255 255 / 0.08)` / `0.15` | Default & interactive hover borders |
| `--input` / `--ring` | `#e5e5e5` / `#a1a1a1` | `rgb(255 255 255 / 0.14)` / `#737373` | Input outlines & keyboard focus rings |
| `--editor-surface` | `#ffffff` | `#121212` | Code viewer & diff editor well |

### 3.2 Chat Derived Surfaces (`color-mix` Formula)

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--chat-foreground` | `color-mix(in srgb, var(--foreground) 88%, var(--background))` | `90%` mix | Assistant markdown body prose |
| `--chat-foreground-strong` | `color-mix(in srgb, var(--foreground) 98%, var(--background))` | `#ffffff` | Headings, bold emphasis, inline code ink |
| `--chat-foreground-faint` | `var(--muted-foreground)` | `#9a9a9a` | Timestamps, secondary telemetry |
| `--chat-user-surface` | `color-mix(in srgb, var(--foreground) 4%, var(--background))` | `6.5%` mix | User prompt container (subtle neutral tint) |
| `--chat-user-border` | `color-mix(in srgb, var(--foreground) 7%, var(--background))` | `8%` mix | User prompt hairline |
| `--chat-code-surface` | `color-mix(in srgb, var(--foreground) 2.5%, var(--background))` | `#111111` | Fenced code blocks & tool output wells |
| `--chat-code-border` | `color-mix(in srgb, var(--foreground) 8%, var(--background))` | `rgb(255 255 255 / 0.08)` | Code block border |
| `--chat-inline-code-surface` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | `rgb(255 255 255 / 0.07)` | Inline `code` spans |
| `--chat-composer-surface` | `#ffffff` | `#141414` | Floating composer interior |
| `--chat-composer-border` | `color-mix(in srgb, var(--foreground) 12%, var(--background))` | `rgb(255 255 255 / 0.11)` | Floating composer border |
| `--palette-selection-surface` | `color-mix(in srgb, var(--foreground) 6.5%, var(--popover))` | `9%` mix | Active row in command palette & context menus |
| `--palette-selection-ring` | `color-mix(in srgb, var(--foreground) 11%, transparent)` | `14%` mix | Crisp inner ring on active menu row |

### 3.3 Strict Semantic State Tokens (Use ONLY for Real State)

| State | Tokens | Light | Dark | Allowed Usage |
| --- | --- | --- | --- | --- |
| **Destructive / Error** | `--destructive`, `--destructive-foreground`, `--destructive-surface`, `--destructive-border` | `#e40014` / `#ffffff` | `#ff6568` / `#3b0a0a` | Delete confirmations, tool failures, abort/steer interrupts |
| **Success** | `--status-success`, `--status-success-bg`, `--status-success-border` | `#147638` | `#86efac` | Exit `0`, passing tests, completed checkmarks |
| **Warning / Queued** | `--status-warning`, `--status-warning-text`, `--status-warning-bg` | `#ca8a04` | `#eab308` | Pending approvals, retries, high context usage, queued items |
| **Info / Active Focus** | `--status-info`, `--status-info-bg` | `#0969da` | `#4493f8` | Unread indicators, links, text selection |
| **Git & Diff** | `--git-added`, `--git-modified`, `--git-deleted`, `--git-renamed`, `--git-untracked`, `--diff-added-bg`, `--diff-removed-bg` | `#587c0c` / `#895503` / `#ad0707` / `#007acc` / `#007100` | `#81b88b` / `#e2c08d` / `#c74e39` / `#73c991` / `#73c991` | File status indicators and line-level diff washes ONLY |

### 3.4 Elevation Shadows & Utility Classes
- Shadows: `--shadow-xs`, `--shadow-card`, `--shadow-floating`, `--shadow-pill`.
- Scrollbars: `.scrollbar-sleek` (transparent until hovered, 6px rounded neutral thumb).
- Typography/Status helpers: `.pi-tabular`, `.pi-mono`, `.pi-label-caps`, `.pi-shimmer-text`, `.pi-kbd`, `.theme-transition-disabled`.

---

## 4. Yanis Lebzar Motion Rules & Spring Presets

Import spring constants from `@/components/primitives` (`packages/desktop/src/components/primitives/index.ts`). Wrap the app root in `<MotionConfig reducedMotion="user">` in Wave 2 so every `motion/react` primitive honors OS reduced-motion automatically alongside `resolveSpring()`.

| Preset | Physics (`stiffness`, `damping`, `mass`) | Use For |
| --- | --- | --- |
| `SPRING_SNAPPY` | `520, 36, 0.8` | Segmented thumbs (`layoutId`), morphing button width/label, popovers, menus |
| `SPRING_SMOOTH` | `380, 34, 0.9` | List reflow (`layout`), sidebar/inspector width transitions, progress rings |
| `SPRING_GENTLE` | `280, 30, 1.0` | Collapsible disclosure drawers (`SpringCollapse`), modals |
| `SPRING_ODOMETER` | `420, 32, 0.7` | Vertical spring-rolling digit columns (`OdometerNumber`) |
| `SPRING_CHECK` | `500, 28, 0.7` | Tactile checkbox fill & SVG checkmark `pathLength` draw |
| `TACTILE_TAP` | `{ scale: 0.97 }` | Universal `whileTap` compression on interactive buttons & pills |

### Kinetic Craft Rules
1. **Shared-element `layoutId` pills**: Whenever an active selection moves between sibling tabs, modes, or menu rows, slide a shared `motion.span` with `SPRING_SNAPPY` — never abruptly swap background colors.
2. **In-place state morphing**: Action buttons (`Copy`, `Revert`, `Delete`, `Run`) morph width and blur-crossfade icons/labels in place via `<MorphButton />`. Destructive actions use `requireConfirm` inline two-step confirmation instead of disruptive browser alerts.
3. **Rolling telemetry**: Live counts (tokens, diff `+N −M`, elapsed seconds, queued count) use `<OdometerNumber />` so numeric changes glide vertically without horizontal jitter.
4. **Whisper-quiet liveness**: Thinking/working labels use `<ShimmerText active />` and indeterminate `<ProgressRing indeterminate />` — calm monochrome motion, never frantic neon spinners.
5. **Zero-jank disclosures**: Expandable thinking traces, tool outputs, and file groups use `<SpringCollapse open={...} />` (`height: 0 → auto` + opacity + subtle `2px` blur settle).

---

## 5. Tactile Motion Primitive Kit API (`components/primitives`)

All primitives are exported from [`packages/desktop/src/components/primitives/index.ts`](../packages/desktop/src/components/primitives/index.ts):

| Primitive | Key Props | Behavior |
| --- | --- | --- |
| **`SegmentedControl<T>`** | `options: SegmentedOption<T>[]`, `value: T`, `onChange`, `layoutId`, `size?: "sm" \| "md"`, `fullWidth?`, `ariaLabel?` | Shared-element `layoutId` sliding thumb (`--card` + `--shadow-pill`), roving focus + arrow/Home/End keyboard navigation. |
| **`OdometerNumber`** | `value: number \| string`, `prefix?`, `suffix?`, `className?`, `ariaLabel?` | Right-aligned per-digit vertical spring roll (`SPRING_ODOMETER` + subtle blur), direction-aware (up on increment, down on decrement), `tabular-nums`, reduced-motion static fallback. |
| **`MorphButton`** | `state?: "idle" \| "loading" \| "success" \| "confirm" \| "error"`, `variant?: "primary" \| "secondary" \| "ghost" \| "destructive"`, `size?: "sm" \| "md"`, `idleLabel`, `loadingLabel?`, `successLabel?`, `confirmLabel?`, `errorLabel?`, `*Icon?`, `requireConfirm?`, `confirmTimeoutMs?`, `onClick?`, `onConfirmCancel?` | Spring `layout="size"` width morph + `AnimatePresence mode="popLayout"` blur/y label swap + built-in auto-resetting two-step inline confirmation pill. |
| **`ProgressRing`** | `progress: number` (`0..1`), `segments?: number`, `size?`, `strokeWidth?`, `indeterminate?`, `tone?: "neutral" \| "success" \| "warning"`, `ariaLabel?` | Continuous SVG `pathLength` ring, Yanis Lebzar discrete segmented checklist ring (`segments >= 2`), or spinning indeterminate arc for running commands. |
| **`SpringCollapse`** | `open: boolean`, `blur?: boolean` (default `true`), `children`, `className?`, `contentClassName?`, `id?` | Fluid `height: 0 → "auto"` + `opacity` + optional `blur(2px) → blur(0px)` disclosure using `SPRING_GENTLE` with safe post-settle overflow. |
| **`TactileCheckbox`** | `checked: boolean`, `onChange`, `ariaLabel`, `label?`, `disabled?`, `id?`, `className?` | `16px` crisp rounded square that fills solid `--primary` and draws an SVG checkmark via `pathLength` using `SPRING_CHECK`. |
| **`ShimmerText`** | `active: boolean`, `children`, `as?: "span" \| "p" \| "div"`, `className?` | Monochrome gradient shimmer sweep (`.pi-shimmer-text`) while active, settling immediately to crisp static ink when done. |
| **`FloatingPopover`** | `open: boolean`, `onOpenChange`, `trigger?`, `children`, `align?: "start" \| "center" \| "end"`, `side?: "top" \| "bottom"`, `sideOffset?`, `ariaLabel?` | Glassmorphic floating panel (`--floating-surface`, `blur(16px)`, `--shadow-floating`) with `scale: 0.96 → 1` spring reveal, Escape & outside-click dismissal. |
| **`ContextMenu`** | `open: boolean`, `onOpenChange`, `items: ContextMenuItem[]`, `trigger?`, `position?: { x, y }`, `align?`, `side?`, `ariaLabel?` | Anchored dropdown or cursor-positioned menu with shared `layoutId` highlight pill, icons, shortcuts, checkable items, destructive styling, and full arrow/Home/End/Enter/Escape navigation. |
