import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'

export const PRIVACY_SETTING_ANCHORS = {
  overview: 'privacy-overview',
  diagnostics: 'privacy-diagnostics'
} as const

export const getPrivacyPaneSearchEntries = createLocalizedCatalog(() => [
  {
    targetSectionId: PRIVACY_SETTING_ANCHORS.overview,
    title: translate('auto.components.settings.privacy.search.a966af0840', 'Privacy & diagnostics'),
    description: translate(
      'auto.components.settings.privacy.search.localDescription',
      'Local app diagnostics and troubleshooting.'
    ),
    keywords: [
      ...translateSearchKeyword('auto.components.settings.privacy.search.10124159f1', 'privacy'),
      ...translateSearchKeyword('auto.components.settings.privacy.search.3922051573', 'data'),
      ...translateSearchKeyword(
        'auto.components.settings.privacy.search.c0494ff48a',
        'diagnostics'
      ),
      ...translateSearchKeyword('auto.components.settings.privacy.search.local', 'local')
    ]
  },
  {
    targetSectionId: PRIVACY_SETTING_ANCHORS.diagnostics,
    title: translate('auto.components.settings.privacy.search.6d258d2ed6', 'Diagnostics'),
    description: translate(
      'auto.components.settings.privacy.search.localDiagnosticsDescription',
      'Create a local diagnostic file to review on this computer.'
    ),
    keywords: [
      ...translateSearchKeyword(
        'auto.components.settings.privacy.search.c0494ff48a',
        'diagnostics'
      ),
      ...translateSearchKeyword('auto.components.settings.privacy.search.local', 'local'),
      ...translateSearchKeyword('auto.components.settings.privacy.search.export', 'export')
    ]
  }
])
