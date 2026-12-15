import { useState } from 'react'
import { ExternalLink, Puzzle, Settings2 } from 'lucide-react'
import { Trans } from 'react-i18next'
import { i18n } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { ThemeSlotControl, useThemeLooks } from './ThemeLookGallery'
import { ThemeLookCarousel, openThemePluginDirectory } from './ThemeLookCarousel'
import { PrismThemePicker } from '@/components/settings/appearance/themes/PrismThemePicker'
import { ThemeModeControl } from './ThemeModeControl'
import { themeLookSettingsUpdate } from './onboarding-theme-look-settings'
import { useSystemPrefersDark } from '@/hooks/theme/use-system-prefers-dark'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type { ThemeLook, ThemeLookBase } from './onboarding-theme-looks'

type ThemeStepProps = {
  theme: GlobalSettings['theme']
  onThemeChange: (theme: GlobalSettings['theme']) => void
  settings: GlobalSettings | null
  updateSettings: (updates: Partial<GlobalSettings>) => Promise<void>
  /** Settings as the step found them; each pick replaces only its own mode's slot from here. */
  lookBaseline: GlobalSettings | null
  onLookBaselineChange: (settings: GlobalSettings) => void
}

export function applyOnboardingThemeSelection(
  id: GlobalSettings['theme'],
  onThemeChange: (theme: GlobalSettings['theme']) => void,
  updateSettings: (updates: Partial<GlobalSettings>) => Promise<void>
): void {
  onThemeChange(id)
  // Persist immediately so later onboarding setting writes cannot reapply the old theme.
  void updateSettings({ theme: id })
}

export function ThemeStep({
  theme,
  onThemeChange,
  settings,
  updateSettings,
  lookBaseline
}: ThemeStepProps) {
  const t = useTranslate()
  const systemPrefersDark = useSystemPrefersDark()
  const osBase: ThemeLookBase = systemPrefersDark ? 'dark' : 'light'
  const [systemSlot, setSystemSlot] = useState<ThemeLookBase | null>(null)
  const { looks, selected, pluginTerminalThemes } = useThemeLooks(settings, lookBaseline)
  // Why a slot picker under System: both looks persist, and only the OS chooses which one shows.
  const base: ThemeLookBase = theme === 'system' ? (systemSlot ?? osBase) : theme

  const pickLook = (look: ThemeLook): void => {
    if (settings && lookBaseline) {
      void updateSettings(
        themeLookSettingsUpdate(look, settings, lookBaseline, pluginTerminalThemes)
      )
    }
  }

  return (
    <div className="space-y-5">
      <section className="space-y-2.5">
        <ThemeSectionHeading title={t('components.onboarding.theme.presets', 'Theme preset')} />
        <PrismThemePicker
          themePreference={theme}
          applyTheme={(id) => applyOnboardingThemeSelection(id, onThemeChange, updateSettings)}
        />
      </section>

      <section className="space-y-2.5">
        <ThemeSectionHeading
          title={t('components.onboarding.theme.looks.colorMode', 'Color mode')}
        />
        <ThemeModeControl
          value={theme}
          onChange={(id) => {
            setSystemSlot(null)
            applyOnboardingThemeSelection(id, onThemeChange, updateSettings)
          }}
        />
      </section>

      <ThemeLookCarousel
        looks={looks[base]}
        selectedId={selected[base]}
        onPick={pickLook}
        ariaLabel={
          base === 'dark'
            ? t('components.onboarding.theme.looks.darkLooks', 'Dark looks')
            : t('components.onboarding.theme.looks.lightLooks', 'Light looks')
        }
        header={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ThemeSectionHeading title={t('components.onboarding.theme.looks.themes', 'Theme')} />
            {theme === 'system' && (
              <div className="w-60 shrink-0">
                <ThemeSlotControl value={base} osBase={osBase} onChange={setSystemSlot} />
              </div>
            )}
          </div>
        }
      />

      <div className="space-y-1.5 px-1 text-[12px] text-muted-foreground">
        <div className="flex items-center gap-2">
          <Puzzle className="size-3.5" />
          <span>
            {t(
              'components.onboarding.theme.looks.pluginsHint',
              'More themes are available as plugins.'
            )}
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            onClick={openThemePluginDirectory}
          >
            {t('components.onboarding.theme.looks.browseThemePlugins', 'Browse theme plugins')}
            <ExternalLink className="size-3" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <Settings2 className="size-3.5" />
          <span>
            <Trans
              i18n={i18n}
              defaults={t(
                'auto.components.onboarding.ThemeStep.moreTerminalOptions',
                'More terminal options, including font, cursor, and palette, in <settings>Settings → Terminal</settings>'
              )}
              components={{ settings: <span className="font-medium text-foreground" /> }}
            />
          </span>
        </div>
      </div>
    </div>
  )
}

function ThemeSectionHeading({ title }: { title: string }): React.JSX.Element {
  return <h3 className="text-sm font-medium text-foreground">{title}</h3>
}
