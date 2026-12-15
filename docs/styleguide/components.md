# Pih component specs

Per-primitive detail behind [`docs/STYLEGUIDE.md`](../STYLEGUIDE.md#components). Read the section for the primitive you are adding or changing.

## Primitive conventions

The shadcn-style wrappers in `src/renderer/src/components/ui/` follow a consistent pattern:

- Most carry a `data-slot="<name>"` attribute on their root for CSS targeting — do not strip it. The non-shadcn helpers in this folder (`sonner`, `repo-multi-combobox`) don't follow this pattern and shouldn't be modeled when adding new primitives that should.
- Use `cn()` for class merging. Pass user `className` last so callers can override.
- Use `class-variance-authority` (CVA) for variants when there are multiple.
- Most wrap a Radix UI primitive. Exceptions are `command` (wraps `cmdk`), `sonner` (wraps `sonner`), and the visual-only wrappers (`badge`, `button-group`, `card`, `input`), which apply tokens and Tailwind utilities directly. Never reimplement headless behavior; extend the existing wrapper.

## Buttons (`button.tsx`)

Variants in priority order:

| Variant       | Use case                                                           |
| ------------- | ------------------------------------------------------------------ |
| `default`     | The single affirmative action in a flow.                           |
| `secondary`   | Lower-emphasis sibling next to a `default`.                        |
| `outline`     | Toolbar / standalone actions where a filled button feels heavy.    |
| `ghost`       | Icon buttons, list-row triggers, anywhere chrome should disappear. |
| `link`        | Inline text actions inside paragraphs.                             |
| `destructive` | Delete, discard, irreversible. Never for Cancel.                   |

Sizes are defined in `button.tsx` (`default`, `sm`, `xs`, `lg`, plus `icon`, `icon-xs`, `icon-sm`, `icon-lg`). Match the size to the surrounding row height — don't drop a `default` button into a 28px toolbar.

Buttons inside `DialogFooter` get an outline on hover, a solid `ring` outline on keyboard focus (`:focus-visible`, so an auto-focused action usually shows no ring when the dialog opens from a click; Chromium may still show it after keyboard input), and a closer outline while pressed (see `main.css`). Disabled and `aria-disabled` buttons skip these cues; a focusable `aria-disabled` button keeps the default `focus-visible` ring. Keep these cues scoped to dialog actions; elsewhere buttons use the default `focus-visible` ring only — toolbar and icon buttons should not get hover outlines.

## Picking the right primitive

| You want…                                                    | Reach for                                  | Don't use                             |
| ------------------------------------------------------------ | ------------------------------------------ | ------------------------------------- |
| Hover-only label on an icon-only button                      | `Tooltip`                                  | `HoverCard` (too heavy), title attr   |
| Hover preview of richer content (avatar + summary)           | `HoverCard`                                | `Tooltip` (no rich content)           |
| Click-revealed menu with actions                             | `DropdownMenu`                             | `Popover` with hand-rolled list       |
| Right-click contextual actions                               | `ContextMenu`                              | `DropdownMenu` (different invocation) |
| Click-revealed surface with arbitrary content (form, picker) | `Popover`                                  | `Dialog` (it traps focus and dims)    |
| Modal that demands a decision before you continue            | `Dialog`                                   | `Popover`, inline overlay             |
| Drawer / panel sliding in from an edge                       | `Sheet`                                    | `Dialog` centered                     |
| Single choice from a known list                              | `Select`                                   | Custom listbox                        |
| Single choice with search / fuzzy filtering                  | `Command` inside `Popover`                 | `Select` (no search)                  |
| Multi-select with search                                     | `repo-multi-combobox` (mirror its pattern) | Roll a new one                        |
| Transient confirmation ("Saved", "Copied")                   | `sonner` toast                             | `Dialog`, inline banner               |
| Persistent inline status ("3 errors")                        | inline text + `Badge`                      | toast (toasts disappear)              |

If you find yourself styling around a primitive (`<Popover>` to act like a `<Dialog>`, or vice versa), stop and reconsider — the focus-management semantics differ and a future contributor will be misled by the mismatch.

## Tooltips

Tooltips exist to _name_ a control whose meaning isn't obvious from its appearance. They are not the place to teach, persuade, or warn — anything users need to read while acting belongs in the visible UI.

- **Use a tooltip when:** an icon-only button or compact chip needs a label. Toolbar icons, badges with abbreviations, truncated paths.
- **Don't use a tooltip when:** the control already has a visible label, the content is interactive (links, buttons), or the message is critical (errors, blocking warnings — those go inline).
- **Mounting:** the global `<TooltipProvider>` lives at the App root. Tooltips wait 600 ms on each hover; don't nest a second `TooltipProvider` unless a tightly-scoped surface needs a longer delay.
- **Trigger pattern:** wrap the trigger element with `<TooltipTrigger asChild>` so the tooltip's accessibility props attach to the button (not a wrapper span). This is required for keyboard focus to surface the tooltip.
- **Placement:** default `side="top" sideOffset={4}` — match the toolbar pattern in `sidebar/SidebarToolbar.tsx`. Pick a different side only when the default would clip against the viewport.
- **Shortcut chips inside tooltips:** if the action has a keyboard shortcut, append `<ShortcutKeyCombo />` rather than baking the keys into the label string. The chips render correctly per platform; baked-in strings drift.

```tsx
<Tooltip>
  <TooltipTrigger asChild>
    <Button variant="ghost" size="icon-sm" onClick={openSettings}>
      <Settings />
    </Button>
  </TooltipTrigger>
  <TooltipContent side="top" sideOffset={4}>
    Settings
  </TooltipContent>
</Tooltip>
```

## Icons

Icons come from **`lucide-react`**. Don't import a second icon library and don't port third-party brand artwork (including Google/Gemini/Anthropic/Claude art from Prism) into Pih UI. Pih's own mark lives at `resources/logo.svg` (app/tray art in `resources/`) and `docs/assets/pih-mark.svg` (docs).

- **Default size:** `size-4`. `Button` auto-applies this to any `<svg>` it contains via `[&_svg:not([class*='size-'])]:size-4`, so most call sites don't need to set a size on the icon.
- **`size-3` / `size-3.5`:** for metadata, captions, and dense list rows where `size-4` is too loud.
- **`size-7`+:** for featured/empty-state hero icons only.
- **Stroke width:** lucide's default. Don't override per-icon.
- **Color:** inherit from surrounding text — `text-muted-foreground` for secondary, `text-destructive` for destructive, etc. Don't apply a token to the SVG directly when the parent already carries the right color.
- **Spinner:** the canonical loading icon is `<Loader2 className="size-4 animate-spin" />`. For 3s+ multi-step work, prefer a label that names the stage ("Cloning…" → "Installing…") over an unlabeled spinner. See [in-flight feedback](./ux-rules.md#1-match-in-flight-feedback-to-perceived-duration).

## Keyboard shortcut chips

Use **`<ShortcutKeyCombo />`** from `src/renderer/src/components/ui/ShortcutKeyCombo.tsx`. It renders a consistent key-cap style and inserts a `+` separator on Windows/Linux (Mac shows adjacent glyphs, no separator). It does **not** transform key strings — the _caller_ picks the platform-appropriate labels and passes them in:

```tsx
const isMac = navigator.userAgent.includes('Mac')
const mod = isMac ? '⌘' : 'Ctrl'
const shift = isMac ? '⇧' : 'Shift'
<ShortcutKeyCombo keys={[mod, shift, 'N']} />
```

See `Landing.tsx` for the canonical pattern. Don't roll a one-off `<kbd>` — kbd chips drift in shape and color across the app fast if everyone styles their own.

Where shortcuts surface in the UI:

- **Tooltips on icon buttons** — append the chip after the label, trailing.
- **Dropdown / context-menu items** — use `<DropdownMenuShortcut>` (or its context-menu equivalent) for the right-aligned chip; don't position one yourself.
- **Never on Cancel, Dismiss, or `link`-variant inline actions** — see [the back-out path](./ux-rules.md#3-dont-overload-the-back-out-path).

**The label MUST match the actual binding for the platform.** If the keyboard handler reads `metaKey` on Mac and `ctrlKey` elsewhere, the chip must show `⌘` on Mac and `Ctrl` elsewhere. Mismatched chips are worse than no chip.

## Form anatomy

The pattern in `src/renderer/src/components/settings/SettingsFormControls.tsx` is the house style for any label + control + helper text. Match it for new forms:

- **Outer stack:** `space-y-3` for full-section forms (`ThemePicker`); `space-y-2` for compact single-control fields (`ColorField`, `NumberField`). Pick by density, not preference.
- **Label group:** `space-y-1` containing `<Label>` and a description in `text-xs text-muted-foreground`.
- **Control:** the shadcn primitive (`<Input>`, `<Select>`, etc.). Errors surface via `aria-invalid`; the input primitive already maps that to a destructive ring — don't paint your own.
- **Trailing metadata:** `text-2xs text-muted-foreground` below the control (e.g., "Current: 14px · Default: 13px"), not next to the label.

## Scrollbars

Three scrollbar classes are defined globally in `main.css`. Apply one of these to overflow containers; don't write a fourth style.

- **`.scrollbar-sleek`** — the default thin, neutral scrollbar for sidebars, lists, popovers. Pair with `.scrollbar-sleek-parent` on a hover-target ancestor if you want the thumb to fade in only on parent hover.
- **`.scrollbar-editor`** — slightly heavier, used inside Monaco-adjacent surfaces.
- **`.worktree-sidebar-scrollbar`** — a fixed 8px custom lane, reserved whether or not the list overflows, so rows keep the same width at rest, on hover and as the list grows. Both standard scrollbar properties stay `auto` (even when combined with `.scrollbar-sleek`, hover included), because Chromium ignores `::-webkit-scrollbar` while either is set. The thumb stays visible at rest whenever the list overflows (and hides during section drag via `data-sidebar-drag-active`). Used only in the worktree sidebar.

## Motion

Springy but restrained; everything is CSS or a tiny compositor-only primitive, never a runtime animation library.

- **Tokens (`src/renderer/src/assets/main.css`):** `--motion-duration-fast` (120ms), `--motion-duration-base` (180ms), `--motion-duration-slow` (280ms); `--motion-ease-out`, `--motion-ease-in-out`, `--motion-ease-spring-soft`, `--motion-ease-spring-pop`. Use these instead of ad-hoc durations and curves.
- **Primitives (`src/renderer/src/components/ui/motion/`):** `SlidingIndicator` (active pill that tracks the active item with transform geometry), `Pressable` / `pressableClasses` (tactile press + spring release, composed into `Button`), `RollingCount` (per-digit odometer), `Skeleton` (shimmer placeholder), `SelectionBar` (batch-selection pill with rolling count), `SpringCollapse` (spring-eased `Collapse`), `useListReorderTransition` (View Transitions for drag/keyboard reorders).
- **Rules:** animate `transform`/`opacity` only, keep controls under 320ms, never animate keyboard highlighters, and pause or drop endless loops offscreen (`data-animation-offscreen`, `data-row-offscreen`). Every motion primitive carries `data-motion` and an explicit `motion-reduce:` path; under reduced motion `RollingCount` renders plain final text and indicators snap to their final geometry.
- **Shadows:** use the documented tokens — `shadow-floating`, `shadow-floating-glass`, `shadow-dialog`, `shadow-menu`, `shadow-palette` — instead of arbitrary `shadow-[…]` recipes.

### P2 motion primitives (landed)

P2 ports Obsidian Prism's damped-spring physics and motion tiers as pure Pih modules (GPL-3.0-only; see `docs/PRISM_ORIGIN.md`). They are the default motion contract on `main` and replace ad-hoc springs/timing in components.

- **Tiers (`lib/motion/tiers.ts`):** `off`, `subtle`, `standard`, `ultra` (default for motion and ambient). `ultra` runs the full Prism ambient/ripple/stream/caret and springs; `standard` allows named-surface springs and switches; `subtle` keeps state transitions only; `off` keeps final states and color-only transitions. Reduced motion always resolves to `off` for movement.
- **Springs (`lib/motion/spring.ts`, `animate.ts`, `glide.ts`):** presets `snappy`, `micro`, `indicator`, `default`, `gentle`, `bouncy` with stiffness/damping/mass; `springLinear()`, `animateSpring()`, `staggerSpring()`, `glideIndicator()`. CSS `linear()`/WAAPI only — never a new runtime animation dependency.
- **React helpers (`components/ui/motion/use-motion-tier.ts`):** read/set tiers; `Pressable`, `SlidingIndicator`, `RollingCount`, `SpringCollapse`, `useListReorderTransition` consume the tier instead of hardcoded timing. Keep `data-motion` and explicit `motion-reduce:` paths.
- **Ambient (`components/ambient/**`):** lazy canvas ripple/aura host for the home/conversation backdrop. Ambient defaults to `ultra` with the full Prism palette and stays on in every theme (opt-out tiers). Pauses offscreen/hidden, releases backing stores, exposes dispose, and is disabled under reduced motion/reduce effects.
- **Stream fade & smooth caret (`lib/motion/stream-fade*.ts`, `smooth-caret*.ts`):** progressive ink fade for streaming Pi turns (never animate the whole transcript; reduced motion = instant text) and a default-on composer caret controller (IME-safe, device-pixel snapped). Wired into P3 composer and P4 streaming text.

## Shell command cards (P3 contract, landed)

Structured shell command cards are the primary shell surface. `components/native-chat/composer/controls/shell-card` owns the shared card primitive; the composer (`NativeChatShellResultRow` / `NativeChatShellSurfaces`) and chat timeline command rows render it through the same contract.

- **Anatomy:** command line (monospace) → status pill (running / exit code / failed) → duration and summary → output body (streamed then final, stderr distinct, long logs clamped with expand/collapse) → actions: copy, cancel while running, dismiss, **Open in terminal / Switch to terminal**.
- **Truthfulness:** status comes only from real exit code/output data; running state is neutral, failure names what failed. Never infer success from silence.
- **Composer link:** `!` shell mode and the Shell pill author the same card. Composer-side shell controls live under `components/native-chat/composer/controls/`.
- **Terminal policy:** the card's Open/Switch action is one of the documented entry points for the real terminal (also pane/session menu, command palette, shortcut, Settings → Terminal). The terminal itself keeps every PTY feature and is not a primary new-tab/onboarding entry.

### Composer optics (P3, landed)

- **Context vial:** replace/augment `NativeChatContextUsageRing` with a vial whose fill reflects actual Pi context usage and the real model context window (never hardcoded 512K). Keep an accessible ring/percent fallback; pause when hidden/reduced motion; 2D fallback preferred.
- **Thinking / effort cut-crystal:** keep Pi's 7 thinking levels, keyboard cycle and width-stable labels; the cut-crystal/starfield is a material layer (use `--pih-cut-*`/`.pih-cut-crystal*`). Reduced motion shows the final state.
- **Glass/light-edge composer:** use `.pih-glass*` + `.pih-light-edge` on the composer card only; blur never spreads to rows/lists. Default-on smooth caret respects IME and reduced motion.

## Pih themes & optical materials (P1)

Theme presets are applied as `data-pih-theme` on `<html>` (Pih Monochrome is the default, no visual change from the monochrome baseline). Presets ported from Obsidian Prism (GPL-3.0-only, RMvdesi) live in `src/renderer/src/assets/themes/`:

- **Theme ids:** `monochrome` (default, follows light/dark), `obsidian-dark` (dark), `warm-charcoal` (dark), `daylight-crystal` (light), `warm-alabaster` (light). A preset only paints while the document scheme matches its polarity; otherwise the renderer resolves to `monochrome`.
- **Renderer API (`src/renderer/src/app-shell/appearance/pih-theme.ts`):** `usePihTheme()`, `setPihTheme(id)`, `applyPihTheme(id, { dark })`, `resolveAppliedPihTheme(id, dark)`, `PIH_THEME_IDS`, `PIH_THEMES`, storage key `pih.appearance.theme`.

**L2 material tokens** (all `--pih-*`, defined in `assets/themes/prism-optics.css` and overridden per palette): `--pih-glass-blur`, `--pih-glass-saturate`, `--pih-glass-tint`, `--pih-glass-tint-strong`, `--pih-glass-filter`, `--pih-glass-filter-strong`, `--pih-glass-sheen`, `--pih-glass-sheen-image`, `--pih-light-edge`, `--pih-light-edge-soft`, `--pih-inner-light-image`, `--pih-rim-gradient`, `--pih-rim-opacity`, `--pih-rim-glow`, `--pih-smoked-surface`, `--pih-smoked-sheen`, `--pih-smoked-border`, `--pih-cut-facet-1/2/3`, `--pih-cut-gradient`, `--pih-cut-glow`, `--pih-focus-glow`.

**Utility classes:** `.pih-glass` / `.pih-glass-strong` (frosted floating surfaces — blur only here), `.pih-smoked` (solid smoked menu/card surface, no blur), `.pih-light-edge` (1px inset rim highlight overlay; host must be positioned), `.pih-rim` (single-hue hairline gradient via mask; host must be positioned), `.pih-inner-light`, `.pih-cut-crystal`, `.pih-cut-facet`, `.pih-rim-glow`. Tailwind color tokens `pih-glass`, `pih-glass-strong`, `pih-smoked`, `pih-rim`, `pih-cut` map to the same variables.

**Accessibility / performance:** blur is limited to `.pih-glass*` (floating surfaces, select, hover card) and never applied to rows or lists. `prefers-reduced-transparency: reduce`, `:root[data-reduce-effects]`, and `:root[data-pih-reduced-transparency]` make glass surfaces solid (`var(--popover)`), drop backdrop filters, and remove sheen/inner light. Rims are single-hue linear gradients (no rainbow chrome). Add a `data-pih-theme-scope` element with `data-pih-theme` + `.dark`/`.light` to render a preset inline (used by fixtures/previews).

**Provenance:** `assets/themes/prism-optics.css`, `assets/themes/prism-palettes.css`, and `assets/themes/prism-theme-previews.css` carry the Obsidian Prism (commit `41c40706`, v1.1.0-beta.5, GPL-3.0-only) modification header and are listed in the Prism origin manifest.
