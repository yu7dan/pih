import type { ReactNode } from 'react'
import type { PihThemeId } from '@/app-shell/appearance/pih-theme'
import { applyDocumentTheme } from '@/app-shell/appearance/document-theme'

export type OpticalFixtureTheme =
  | 'monochrome-dark'
  | 'monochrome-light'
  | 'obsidian-dark'
  | 'warm-charcoal'
  | 'daylight-crystal'
  | 'warm-alabaster'

export type OpticalFixtureThemeSpec = {
  id: PihThemeId
  dark: boolean
}

export const OPTICAL_FIXTURE_THEMES: readonly OpticalFixtureTheme[] = [
  'monochrome-dark',
  'monochrome-light',
  'obsidian-dark',
  'warm-charcoal',
  'daylight-crystal',
  'warm-alabaster'
]

export function opticalFixtureThemeSpec(theme: OpticalFixtureTheme): OpticalFixtureThemeSpec {
  switch (theme) {
    case 'monochrome-dark':
      return { id: 'monochrome', dark: true }
    case 'monochrome-light':
      return { id: 'monochrome', dark: false }
    case 'obsidian-dark':
      return { id: 'obsidian-dark', dark: true }
    case 'warm-charcoal':
      return { id: 'warm-charcoal', dark: true }
    case 'daylight-crystal':
      return { id: 'daylight-crystal', dark: false }
    case 'warm-alabaster':
      return { id: 'warm-alabaster', dark: false }
  }
}

/** Shared theme-scope frame so optical fixtures cover Monochrome (light/dark) + the four Prism themes. */
export function OpticalFixtureFrame({
  theme,
  children,
  width
}: {
  theme: OpticalFixtureTheme
  children: ReactNode
  width?: number
}): React.JSX.Element {
  const spec = opticalFixtureThemeSpec(theme)
  return (
    <div
      data-pih-theme-scope
      data-pih-theme={spec.id}
      data-optical-fixture-theme={theme}
      className={`${spec.dark ? 'dark' : 'light'} rounded-lg bg-background text-foreground`}
      style={width ? { width } : undefined}
    >
      <div className="native-chat-appearance p-4">{children}</div>
    </div>
  )
}

/** Fixture setup: align the document polarity so Monochrome light/dark shots are self-contained. */
export function applyOpticalFixtureTheme(theme: OpticalFixtureTheme): void {
  const spec = opticalFixtureThemeSpec(theme)
  applyDocumentTheme(spec.dark ? 'dark' : 'light', { disableTransitions: false })
}
