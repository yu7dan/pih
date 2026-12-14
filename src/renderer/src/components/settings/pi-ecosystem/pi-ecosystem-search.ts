import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import type { SettingsSearchEntry } from '../search/settings-search'
import { translateSearchKeyword } from '../search/settings-search-keywords'

export const PI_ECOSYSTEM_PROVIDERS_SECTION_ID = 'pi-ecosystem-providers'

export const getPiEcosystemSearchEntries = createLocalizedCatalog((): SettingsSearchEntry[] => [
  {
    title: translate('settings.piEcosystem.search.title', 'Pi Ecosystem'),
    description: translate(
      'settings.piEcosystem.search.description',
      'Manage Pi skills, extensions, prompt templates, themes, providers, and auth.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.piEcosystem.search.keywordPi', 'pi'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordSkills', 'skills'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordExtensions', 'extensions'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordPrompts', 'prompt templates'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordThemes', 'themes')
    ]
  },
  {
    targetSectionId: PI_ECOSYSTEM_PROVIDERS_SECTION_ID,
    title: translate('settings.piEcosystem.search.providersTitle', 'Providers & Auth'),
    description: translate(
      'settings.piEcosystem.search.providersDescription',
      'Inspect Pi provider credentials, models.json, and auth.json without exposing secrets.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.piEcosystem.search.keywordProviders', 'providers'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordAuth', 'auth'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordLogin', 'login'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordModels', 'models'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordKeys', 'api key')
    ]
  },
  {
    targetSectionId: 'pi-ecosystem-skill',
    title: translate('settings.piEcosystem.skill.title', 'Skills'),
    description: translate(
      'settings.piEcosystem.search.skillsDescription',
      'Pi skills discovered in the agent directory and workspace .pi folder.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.piEcosystem.search.keywordSkills', 'skills'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordSkill', 'skill'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordMd', 'SKILL.md')
    ]
  },
  {
    targetSectionId: 'pi-ecosystem-extension',
    title: translate('settings.piEcosystem.extension.title', 'Extensions'),
    description: translate(
      'settings.piEcosystem.search.extensionsDescription',
      'Pi extensions discovered in the agent directory and workspace .pi folder.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.piEcosystem.search.keywordExtensions', 'extensions'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordPlugins', 'plugins')
    ]
  },
  {
    targetSectionId: 'pi-ecosystem-prompt',
    title: translate('settings.piEcosystem.prompt.title', 'Prompt Templates'),
    description: translate(
      'settings.piEcosystem.search.promptsDescription',
      'Pi prompt templates exposed as slash commands.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.piEcosystem.search.keywordPrompts', 'prompt templates'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordCommands', 'commands')
    ]
  },
  {
    targetSectionId: 'pi-ecosystem-theme',
    title: translate('settings.piEcosystem.theme.title', 'Themes'),
    description: translate(
      'settings.piEcosystem.search.themesDescription',
      'Custom Pi theme files discovered in the agent directory and workspace .pi folder.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.piEcosystem.search.keywordThemes', 'themes'),
      ...translateSearchKeyword('settings.piEcosystem.search.keywordTheme', 'theme')
    ]
  }
])
