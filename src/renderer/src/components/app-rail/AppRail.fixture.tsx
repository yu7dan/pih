import React from 'react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { useAppStore } from '@/store'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { AppRail } from './AppRail'
import { applyPihTheme, type PihThemeId } from '@/app-shell/appearance/pih-theme'
import { applyDocumentTheme } from '@/app-shell/appearance/document-theme'

// Tall enough for every page plus "…"; the short one folds into More.
const TALL_PX = 420
const SHORT_PX = 200

function RailFrame({ height }: { height: number }): React.JSX.Element {
  return (
    <div className="flex bg-background" style={{ height }}>
      <AppRail listVisible />
      <div className="w-[220px] bg-worktree-sidebar" />
    </div>
  )
}

// The web bridge has no runtime here; echo writes back so toggles land in the store as they do in the app.
function echoSettingsWrites(overrides: Partial<GlobalSettings> = {}): void {
  useAppStore.setState((state) =>
    state.settings
      ? { settings: { ...state.settings, experimentalAppRail: true, ...overrides } }
      : {}
  )
  window.api.settings.set = async (updates) => {
    const current = useAppStore.getState().settings
    if (!current) {
      throw new Error('The fixture store has no settings to update.')
    }
    return { ...current, ...updates }
  }
}

function click(selector: string): void {
  const element = document.querySelector<HTMLElement>(selector)
  element?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  element?.click()
}

const openCustomize = (): void => click('[data-app-rail-item="customize"]')

export const tall = defineFixture({
  width: 300,
  setup: () => echoSettingsWrites(),
  render: () => <RailFrame height={TALL_PX} />
})

export const customizeOpen = defineFixture({
  width: 300,
  setup: () => echoSettingsWrites(),
  render: () => <RailFrame height={TALL_PX} />,
  interact: openCustomize
})

export const skillsOn = defineFixture({
  width: 300,
  setup: () => echoSettingsWrites({ showSkillsButton: true }),
  render: () => <RailFrame height={TALL_PX} />,
  interact: openCustomize
})

export const shortFolded = defineFixture({
  width: 300,
  setup: () => echoSettingsWrites(),
  render: () => <RailFrame height={SHORT_PX} />
})

export const shortMoreOpen = defineFixture({
  width: 420,
  setup: () => echoSettingsWrites(),
  render: () => <RailFrame height={SHORT_PX} />,
  interact: async () => {
    click('[data-app-rail-item="more"]')
    await new Promise((resolve) => setTimeout(resolve, 50))
    const sub = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dropdown-menu-sub-trigger"]')
    ).find((element) => element.textContent?.includes('Customize'))
    sub?.focus()
    sub?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  }
})

// Reveal current sits above the account button only while the Workspaces list is in front.
export const otherPageNoReveal = defineFixture({
  width: 300,
  setup: () => {
    echoSettingsWrites()
    useAppStore.setState({ activeView: 'tasks' })
  },
  render: () => <RailFrame height={TALL_PX} />
})

// Signed in, so the bottom button is the account avatar that Reveal current sits above.
const SIGNED_IN_STORE = {
  orcaProfileAuthStatus: {
    activeProfileId: 'fixture',
    configured: true,
    state: 'connected',
    persistence: 'encrypted',
    cloud: {
      cloudProfileId: 'c1',
      userId: 'u1',
      email: 'alex@example.com',
      displayName: 'Alex Chen',
      linkedAt: 1
    }
  }
} as const

export const tallSignedIn = defineFixture({
  width: 300,
  store: SIGNED_IN_STORE,
  setup: () => echoSettingsWrites(),
  render: () => <RailFrame height={TALL_PX} />
})

export const shortFoldedSignedIn = defineFixture({
  width: 300,
  store: SIGNED_IN_STORE,
  setup: () => echoSettingsWrites(),
  render: () => <RailFrame height={SHORT_PX} />
})

type RailOpticalTheme =
  | 'monochrome-light'
  | 'monochrome-dark'
  | 'obsidian-dark'
  | 'daylight-crystal'
  | 'warm-alabaster'

function railOpticalFixture(theme: RailOpticalTheme) {
  const dark = theme === 'monochrome-dark' || theme === 'obsidian-dark'
  const id: PihThemeId =
    theme === 'monochrome-light' || theme === 'monochrome-dark' ? 'monochrome' : theme
  return defineFixture({
    width: 300,
    setup: () => {
      echoSettingsWrites()
      applyDocumentTheme(dark ? 'dark' : 'light')
      applyPihTheme(id, { dark })
    },
    render: () => <RailFrame height={TALL_PX} />
  })
}

export const opticsMonochromeLight = railOpticalFixture('monochrome-light')
export const opticsMonochromeDark = railOpticalFixture('monochrome-dark')
export const opticsObsidianDark = railOpticalFixture('obsidian-dark')
export const opticsDaylightCrystal = railOpticalFixture('daylight-crystal')
export const opticsWarmAlabaster = railOpticalFixture('warm-alabaster')
