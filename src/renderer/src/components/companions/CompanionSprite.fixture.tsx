import { defineFixture } from '../../component-fixtures/component-fixture'
import { i18n } from '../../i18n/i18n'
import { COMPANION_SPECIES, type CompanionSpecies } from './companion-art'
import { CompanionSprite } from './CompanionSprite'

function Gallery({
  species = COMPANION_SPECIES.map((entry) => entry.id)
}: {
  species?: CompanionSpecies[]
}): React.JSX.Element {
  return (
    <div className="flex items-end gap-3 rounded-lg border border-border bg-card p-3">
      {species.map((id) => (
        <div key={id} className="flex flex-col items-center gap-1">
          <CompanionSprite species={id} reducedMotion />
          <span className="text-2xs text-muted-foreground">{id}</span>
        </div>
      ))}
    </div>
  )
}

export const monochrome = defineFixture({
  width: 420,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  render: () => (
    <div className="bg-background p-4 text-foreground">
      <Gallery />
    </div>
  )
})

export const monochromeLight = defineFixture({
  width: 420,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  render: () => (
    <div className="light bg-background p-4 text-foreground">
      <Gallery />
    </div>
  )
})

export const obsidianDark = defineFixture({
  width: 420,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  render: () => (
    <div
      data-pih-theme-scope
      data-pih-theme="obsidian-dark"
      className="dark bg-background p-4 text-foreground"
    >
      <Gallery />
    </div>
  )
})

export const daylightCrystal = defineFixture({
  width: 420,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  render: () => (
    <div
      data-pih-theme-scope
      data-pih-theme="daylight-crystal"
      className="light bg-background p-4 text-foreground"
    >
      <Gallery />
    </div>
  )
})
