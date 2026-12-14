import { getPiStateTitleBrand } from './providers/pi-state-title-marker'
import { isPiAgentTitle } from './agent-title-core'
import {
  getPiCompatibleSyntheticAgentLabel,
  getPiCompatibleTitleBrand
} from './providers/pi-compatible-synthetic-title'
import { memoizeTitleClassification } from './terminal-title-classification-memo'

export const isClaudeAgent: (title: string) => boolean = () => false

function computeAgentLabel(title: string): string | null {
  const piBrand = getPiStateTitleBrand(title) ?? getPiCompatibleTitleBrand(title)
  if (piBrand === 'Pi') {
    return 'Pi'
  }
  if (getPiCompatibleSyntheticAgentLabel(title) === 'Pi') {
    return 'Pi'
  }
  if (isPiAgentTitle(title)) {
    return 'Pi'
  }
  return null
}

/** Pure in `title` — memoized so repeated selector reads skip the regex ladder. */
export const getAgentLabel: (title: string) => string | null =
  memoizeTitleClassification(computeAgentLabel)
