import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'
import type { SettingsSearchEntry } from '../search/settings-search'

export const getCompanionsSettingsSearchEntries = (): SettingsSearchEntry[] => [
  {
    title: translate('settings.companions.title', 'Companions'),
    description: translate(
      'settings.companions.description',
      'Optional pixel companions in the corner. Off by default.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.companions.keywordCompanions', 'companions'),
      ...translateSearchKeyword('settings.companions.keywordMascot', 'mascot'),
      ...translateSearchKeyword('settings.companions.keywordPixel', 'pixel art'),
      ...translateSearchKeyword('settings.companions.keywordEasterEgg', 'easter egg')
    ]
  }
]
