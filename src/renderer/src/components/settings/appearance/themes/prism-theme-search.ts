import type { SettingsSearchEntry } from '../../search/settings-search'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../../search/settings-search-keywords'

export const getPrismThemeEntries = createLocalizedCatalog((): SettingsSearchEntry[] => [
  {
    title: translate('settings.appearance.prismThemes.title', 'Theme presets'),
    description: translate(
      'settings.appearance.prismThemes.description',
      'Optional optical palettes and materials, or the default Pih Monochrome.'
    ),
    keywords: [
      'theme presets',
      'monochrome',
      'obsidian dark',
      'warm charcoal',
      'daylight crystal',
      'warm alabaster',
      'prism',
      'preset',
      ...translateSearchKeyword('settings.appearance.prismThemes.title', 'Theme presets')
    ]
  }
])
