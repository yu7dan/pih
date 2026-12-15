import type React from 'react'
import { useRef } from 'react'
import { Check } from 'lucide-react'

import type { GlobalSettings } from '../../../../../../shared/settings/global-settings-types'
import {
  PIH_THEMES,
  applyPihTheme,
  pihThemeBase,
  resolveAppliedPihTheme,
  setPihTheme,
  usePihTheme,
  type PihThemeId
} from '@/app-shell/appearance/pih-theme'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

type BuiltInTheme = GlobalSettings['theme']

const THEME_COPY: Record<PihThemeId, { label: string; description: string }> = {
  monochrome: {
    label: 'Pih Monochrome',
    description: 'Neutral monochrome foundation; follows light and dark.'
  },
  'obsidian-dark': {
    label: 'Obsidian Dark',
    description: 'Cool near-black glass with a blue light edge.'
  },
  'warm-charcoal': {
    label: 'Warm Charcoal',
    description: 'Warm graphite surfaces with an amber light edge.'
  },
  'daylight-crystal': {
    label: 'Daylight Crystal',
    description: 'Cool daylight glass with a blue light edge.'
  },
  'warm-alabaster': {
    label: 'Warm Alabaster',
    description: 'Warm paper light with a terracotta light edge.'
  }
}

const THEME_LABEL_KEYS: Record<PihThemeId, string> = {
  monochrome: 'settings.appearance.prismThemes.monochrome',
  'obsidian-dark': 'settings.appearance.prismThemes.obsidianDark',
  'warm-charcoal': 'settings.appearance.prismThemes.warmCharcoal',
  'daylight-crystal': 'settings.appearance.prismThemes.daylightCrystal',
  'warm-alabaster': 'settings.appearance.prismThemes.warmAlabaster'
}

const THEME_DESCRIPTION_KEYS: Record<PihThemeId, string> = {
  monochrome: 'settings.appearance.prismThemes.monochromeDescription',
  'obsidian-dark': 'settings.appearance.prismThemes.obsidianDarkDescription',
  'warm-charcoal': 'settings.appearance.prismThemes.warmCharcoalDescription',
  'daylight-crystal': 'settings.appearance.prismThemes.daylightCrystalDescription',
  'warm-alabaster': 'settings.appearance.prismThemes.warmAlabasterDescription'
}

function ThemePreview({ id }: { id: PihThemeId }): React.JSX.Element {
  return (
    <div
      data-pih-theme-preview={id}
      aria-hidden="true"
      className="pih-theme-preview-canvas flex h-[84px] w-full overflow-hidden rounded-md border"
    >
      <div className="pih-theme-preview-sidebar flex w-1/4 flex-col gap-1.5 border-r p-2">
        <span className="pih-theme-preview-muted h-1.5 w-3/4 rounded-full opacity-60" />
        <span className="pih-theme-preview-muted h-1.5 w-full rounded-full opacity-40" />
        <span className="pih-theme-preview-muted h-1.5 w-2/3 rounded-full opacity-40" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2">
        <span className="pih-theme-preview-muted h-1.5 w-1/2 rounded-full opacity-50" />
        <div className="pih-theme-preview-surface flex flex-1 flex-col justify-between rounded-md border p-1.5">
          <div className="flex flex-col gap-1">
            <span className="pih-theme-preview-muted h-1 w-4/5 rounded-full opacity-50" />
            <span className="pih-theme-preview-muted h-1 w-3/5 rounded-full opacity-35" />
          </div>
          <span className="pih-theme-preview-accent inline-block h-2 w-10 rounded-full" />
        </div>
      </div>
    </div>
  )
}

type PrismThemePickerProps = {
  /** Current light/dark/system preference, used to resolve which preset is painting. */
  themePreference: BuiltInTheme
  applyTheme: (theme: BuiltInTheme) => void
  /** Fixed selection for fixtures/previews; live settings read the stored preset. */
  value?: PihThemeId
  className?: string
}

/** Pih Monochrome (default) + four Prism-derived palettes as an accessible radio-card grid. */
export function PrismThemePicker({
  themePreference,
  applyTheme,
  value,
  className
}: PrismThemePickerProps): React.JSX.Element {
  const t = useTranslate()
  const [storedTheme] = usePihTheme()
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const dark = themePreference === 'dark' || (themePreference === 'system' && prefersDark)
  const selected = resolveAppliedPihTheme(value ?? storedTheme, dark)
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])

  const select = (id: PihThemeId): void => {
    setPihTheme(id)
    const base = pihThemeBase(id)
    if (base !== null) {
      applyTheme(base)
      applyPihTheme(id, { dark: base === 'dark' })
      return
    }
    applyPihTheme('monochrome', { dark })
  }

  const moveSelection = (fromIndex: number, step: 1 | -1 | 'first' | 'last'): void => {
    const count = PIH_THEMES.length
    const nextIndex =
      step === 'first' ? 0 : step === 'last' ? count - 1 : (fromIndex + step + count) % count
    buttonRefs.current[nextIndex]?.focus()
    select(PIH_THEMES[nextIndex].id)
  }

  return (
    <div className={cn('space-y-2', className)}>
      <div
        role="radiogroup"
        aria-label={t('settings.appearance.prismThemes.title', 'Theme presets')}
        className="grid gap-3 sm:grid-cols-2"
      >
        {PIH_THEMES.map((theme, index) => {
          const active = selected === theme.id
          const copy = THEME_COPY[theme.id]
          const label = t(THEME_LABEL_KEYS[theme.id], copy.label)
          const description = t(THEME_DESCRIPTION_KEYS[theme.id], copy.description)
          return (
            <button
              key={theme.id}
              ref={(node) => {
                buttonRefs.current[index] = node
              }}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active || (selected === 'monochrome' && index === 0) ? 0 : -1}
              data-pih-theme-option={theme.id}
              aria-label={`${label} — ${description}`}
              onClick={() => select(theme.id)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                  event.preventDefault()
                  moveSelection(index, 1)
                } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                  event.preventDefault()
                  moveSelection(index, -1)
                } else if (event.key === 'Home') {
                  event.preventDefault()
                  moveSelection(index, 'first')
                } else if (event.key === 'End') {
                  event.preventDefault()
                  moveSelection(index, 'last')
                }
              }}
              className={cn(
                'group relative flex flex-col gap-2 rounded-lg border bg-card p-2.5 text-left outline-none transition-[border-color,box-shadow] duration-[var(--motion-duration-fast)] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none',
                active
                  ? 'border-foreground ring-2 ring-ring/60'
                  : 'border-border hover:border-muted-foreground/45'
              )}
            >
              <ThemePreview id={theme.id} />
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
                </span>
                <span
                  className={cn(
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
                    active
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border text-transparent'
                  )}
                  aria-hidden="true"
                >
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {t(
          'settings.appearance.prismThemes.attribution',
          'Theme presets adapted from Obsidian Prism (GPL-3.0-only, RMvdesi).'
        )}
      </p>
    </div>
  )
}
