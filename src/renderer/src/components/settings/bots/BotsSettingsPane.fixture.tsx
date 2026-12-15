import { defineFixture } from '../../../component-fixtures/component-fixture'
import { stubBots } from '../../../component-fixtures/fixture-bots'
import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { useAppStore } from '@/store'
import { i18n } from '../../../i18n/i18n'
import { ConfirmationDialogProvider } from '../../dismiss/confirmation/confirmation-dialog'
import { LOCAL_SETTINGS_HOST_SCOPE } from '../host-scope/settings-host-scope'
import { SettingsSection } from '../section-layout/SettingsSection'
import { BotsSettingsPane } from './BotsSettingsPane'

function Pane(): React.JSX.Element | null {
  const settings = useAppStore((state) => state.settings)
  if (!settings) {
    return null
  }
  const updateSettings = (updates: Partial<GlobalSettings>): void => {
    useAppStore.setState({ settings: { ...settings, ...updates } })
  }
  return (
    <div className="settings-view-shell px-4">
      <SettingsSection
        id="bots"
        title="Assistants"
        description="Pi assistants with a name, memory and automations."
        forceVisible
      >
        <BotsSettingsPane
          settings={settings}
          updateSettings={updateSettings}
          updateCleanupSettings={updateSettings}
          cleanupHostScope={LOCAL_SETTINGS_HOST_SCOPE}
        />
      </SettingsSection>
    </div>
  )
}

export const withWorkspaceCleanup = defineFixture({
  width: 784,
  store: { settings: getDefaultSettings('/Users/test') },
  setup: () =>
    stubBots([], undefined, {
      results: {
        'workspaceCleanup.preview': { evaluatedAt: 0, rows: [] },
        'pairedServerAsks.servers': { servers: [] },
        'pairedServerAsks.list': { cards: [] }
      }
    }),
  interact: async (frame) => {
    await i18n.changeLanguage('en')
    for (const group of frame.querySelectorAll<HTMLButtonElement>(
      '[data-slot="collapsible-trigger"][aria-expanded="true"]'
    )) {
      group.click()
    }
  },
  render: () => (
    <ConfirmationDialogProvider>
      <Pane />
    </ConfirmationDialogProvider>
  )
})

function themedFixture(theme: 'obsidian-dark' | 'daylight-crystal', dark: boolean) {
  return defineFixture({
    width: 784,
    store: { settings: getDefaultSettings('/Users/test') },
    setup: () =>
      stubBots([], undefined, {
        results: {
          'workspaceCleanup.preview': { evaluatedAt: 0, rows: [] },
          'pairedServerAsks.servers': { servers: [] },
          'pairedServerAsks.list': { cards: [] }
        }
      }),
    interact: async () => {
      await i18n.changeLanguage('en')
    },
    render: () => (
      <div
        data-pih-theme-scope
        data-pih-theme={theme}
        className={`bg-background p-4 text-foreground ${dark ? 'dark' : 'light'}`}
      >
        <ConfirmationDialogProvider>
          <Pane />
        </ConfirmationDialogProvider>
      </div>
    )
  })
}

export const obsidianDark = themedFixture('obsidian-dark', true)

export const daylightCrystal = themedFixture('daylight-crystal', false)
