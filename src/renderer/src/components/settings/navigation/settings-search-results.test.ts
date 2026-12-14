import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { setRendererUiLanguage } from '@/i18n/i18n'
import { buildSettingsNavigationMetadata } from './useSettingsNavigationMetadata'
import { buildSettingsSearchResults, rankSettingsSearchResults } from './settings-search-results'
import { isSettingsNavigationTarget } from './settings-navigation-types'

const REMOVED_SECTIONS = ['stats', 'share-skills', 'shared-links', 'orca-account'] as const

// zh ships translated provider titles, so English queries only match through English keywords.
describe('Settings search with the shipped Chinese catalog', () => {
  beforeAll(async () => {
    await setRendererUiLanguage('zh')
  })

  afterAll(async () => {
    await setRendererUiLanguage('en')
  })

  it('finds Pi ecosystem settings and keeps removed panes out of navigation and deep links', () => {
    const sections = buildSettingsNavigationMetadata({
      isMac: true,
      isWindows: false,
      isWebClient: false,
      repos: []
    })
    const results = buildSettingsSearchResults(sections, () => undefined)
    const targetIds = (query: string): string[] =>
      rankSettingsSearchResults(query, results).map((result) => result.targetId)

    expect(targetIds('Pi Ecosystem')).toContain('pi-ecosystem')
    expect(targetIds('Providers & Auth')).toContain('pi-ecosystem-providers')
    for (const removed of REMOVED_SECTIONS) {
      expect(sections.some((section) => section.id === removed)).toBe(false)
      expect(isSettingsNavigationTarget({ pane: removed, repoId: null })).toBe(false)
    }
    expect(sections.some((section) => section.id === 'pi-ecosystem')).toBe(true)
  })
})
