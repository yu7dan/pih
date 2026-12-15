import { defineFixture } from '../../../component-fixtures/component-fixture'
import { useTranslate } from '@/i18n/use-translate'
import { AboutPane } from './AboutPane'
import { SettingsSection } from '../section-layout/SettingsSection'

function AboutFixture(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="bg-background p-8 text-foreground">
      <SettingsSection
        id="about"
        isActive
        title={t('settings.aboutPih.title', 'About Pih')}
        description={t('settings.aboutPih.description', 'Version, license, and attribution.')}
        searchEntries={[]}
      >
        <AboutPane />
      </SettingsSection>
    </div>
  )
}

export const about = defineFixture({
  width: 900,
  render: () => <AboutFixture />
})
