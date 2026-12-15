import { useTranslate } from '@/i18n/use-translate'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { COMPANION_SPECIES, type CompanionSpecies } from '@/components/companions/companion-art'
import {
  setCompanionSpecies,
  setCompanionsEnabled,
  useCompanionSpecies,
  useCompanionsEnabled
} from '@/components/companions/companions-preference'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { CompanionSprite } from '@/components/companions/CompanionSprite'

/** Opt-in pixel companions easter egg. Defaults to off and stays click-through. */
export function CompanionsSettingsPane(): React.JSX.Element {
  const t = useTranslate()
  const enabled = useCompanionsEnabled()
  const species = useCompanionSpecies()

  return (
    <div className="space-y-8">
      <SettingsGroup>
        <SettingsSwitchRow
          label={t('settings.companions.enable', 'Show companions')}
          description={t(
            'settings.companions.enableDescription',
            'Adds a small pixel companion in the corner above the status bar. It is click-through, pauses offscreen, and respects reduced motion.'
          )}
          checked={enabled}
          onChange={() => setCompanionsEnabled(!enabled)}
        />
      </SettingsGroup>
      <SettingsGroup
        title={t('settings.companions.speciesTitle', 'Companion')}
        description={t(
          'settings.companions.speciesDescription',
          'Pick the pixel species that visits when companions are on.'
        )}
        bodyClassName="space-y-4 py-4"
      >
        <div className="flex flex-wrap items-center gap-4">
          <ToggleGroup
            type="single"
            variant="segmented-pill"
            value={species}
            aria-label={t('settings.companions.speciesLabel', 'Companion species')}
            onValueChange={(value) => {
              if (value) {
                setCompanionSpecies(value as CompanionSpecies)
              }
            }}
          >
            {COMPANION_SPECIES.map((option) => (
              <ToggleGroupItem key={option.id} value={option.id} size="sm">
                {t(`settings.companions.species.${option.id}`, option.label)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <CompanionSprite species={species} reducedMotion />
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t(
            'settings.companions.attribution',
            'Pixel companion art adapted from Obsidian Prism (GPL-3.0-only, RMvdesi). Off by default.'
          )}
        </p>
      </SettingsGroup>
    </div>
  )
}
