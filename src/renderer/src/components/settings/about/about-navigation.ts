import { Info } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import type { SettingsNavSection } from '@/components/settings/navigation/settings-navigation-types'
import { getAboutPaneSearchEntries } from './about-search'

export function buildAboutSettingsSection(t: Translate = translate): SettingsNavSection {
  return {
    id: 'about',
    title: t('settings.aboutPih.title', 'About Pih'),
    description: t('settings.aboutPih.description', 'Version, license, and attribution.'),
    icon: Info,
    searchEntries: getAboutPaneSearchEntries(t),
    group: 'about'
  }
}
