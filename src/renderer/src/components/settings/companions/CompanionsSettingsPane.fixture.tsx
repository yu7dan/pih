import { useEffect, useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { i18n } from '../../../i18n/i18n'
import type { PihThemeId } from '@/app-shell/appearance/pih-theme'
import { SettingsSection } from '../section-layout/SettingsSection'
import { CompanionsSettingsPane } from './CompanionsSettingsPane'

function Pane({ theme }: { theme?: { id: PihThemeId; dark: boolean } }): React.JSX.Element {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(true)
  }, [])
  const body = (
    <div
      className={`settings-view-shell bg-background p-6 text-foreground ${theme ? (theme.dark ? 'dark' : 'light') : ''}`}
    >
      <SettingsSection
        id="companions"
        title="Companions"
        description="A pixel companion that sits on the chat composer. On by default; hide it any time."
        forceVisible
      >
        {ready ? <CompanionsSettingsPane /> : null}
      </SettingsSection>
    </div>
  )
  if (!theme) {
    return body
  }
  return (
    <div data-pih-theme-scope data-pih-theme={theme.id}>
      {body}
    </div>
  )
}

export const defaultOn = defineFixture({
  width: 760,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  setup: () => window.localStorage.removeItem('pih.companions.enabled'),
  render: () => <Pane />
})

export const disabled = defineFixture({
  width: 760,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  setup: () => window.localStorage.setItem('pih.companions.enabled', '0'),
  render: () => <Pane />
})

export const obsidianDark = defineFixture({
  width: 760,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  setup: () => window.localStorage.removeItem('pih.companions.enabled'),
  render: () => <Pane theme={{ id: 'obsidian-dark', dark: true }} />
})

export const daylightCrystal = defineFixture({
  width: 760,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  setup: () => window.localStorage.removeItem('pih.companions.enabled'),
  render: () => <Pane theme={{ id: 'daylight-crystal', dark: false }} />
})
