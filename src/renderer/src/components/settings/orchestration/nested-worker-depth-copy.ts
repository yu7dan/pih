import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import { searchKeywords } from '../search/settings-search-keywords'

export function getNestedWorkerDepthTitle(t: Translate = translate): string {
  return t(
    'auto.components.settings.OrchestrationPane.nestedWorkerDepthTitle',
    'Nested Pi subtask depth'
  )
}

export function getNestedWorkerDepthDescription(t: Translate = translate): string {
  return t(
    'auto.components.settings.OrchestrationPane.nestedWorkerDepthDescription',
    'How many generations of dispatched Pi subtasks may spawn their own subtasks. 1 keeps the tree flat: a coordinator dispatches Pi subtasks, and those subtasks do not dispatch.'
  )
}

export function getNestedWorkerDepthSearchKeywords(): string[] {
  return searchKeywords([
    { key: 'auto.components.settings.agents.search.96ba2373b6', fallback: 'agent' },
    { key: 'auto.components.settings.general.search.ec5049e510', fallback: 'nested' },
    { key: 'auto.components.settings.orchestration.search.741dfc03fa', fallback: 'worker' },
    {
      key: 'auto.components.settings.OrchestrationPane.nestedWorkerDepthKeyword',
      fallback: 'pi subtask'
    },
    { key: 'auto.components.settings.orchestration.search.eee028ae14', fallback: 'dispatch' },
    {
      key: 'auto.components.settings.orchestration.search.f5d39af41e',
      fallback: 'child agents'
    }
  ])
}
