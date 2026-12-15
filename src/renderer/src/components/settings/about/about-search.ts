import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import type { SettingsSearchEntry } from '../search/settings-search'

export const ABOUT_SETTING_ANCHORS = {
  overview: 'about-overview',
  license: 'about-license',
  documents: 'about-documents'
} as const

export function getAboutPaneSearchEntries(t: Translate = translate): SettingsSearchEntry[] {
  return [
    {
      title: t('settings.aboutPih.title', 'About Pih'),
      description: t('settings.aboutPih.description', 'Version, license, and attribution.'),
      keywords: ['about', 'pih', 'version', 'license', 'attribution', 'gpl', 'orca', 'prism']
    },
    {
      targetSectionId: ABOUT_SETTING_ANCHORS.license,
      title: t('settings.aboutPih.licenseTitle', 'License & attribution'),
      description: t(
        'settings.aboutPih.licenseDescription',
        'Combined GPL-3.0-only license and upstream credits.'
      ),
      keywords: ['license', 'gpl', 'attribution', 'orca', 'prism', 'pi']
    },
    {
      targetSectionId: ABOUT_SETTING_ANCHORS.documents,
      title: t('settings.aboutPih.documentsTitle', 'Legal documents'),
      description: t(
        'settings.aboutPih.documentsDescription',
        'LICENSE, NOTICE, third-party notices, and source.'
      ),
      keywords: ['license', 'notice', 'third-party', 'source', 'github']
    }
  ]
}
