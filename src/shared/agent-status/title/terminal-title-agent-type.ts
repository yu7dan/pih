import { collectExplicitAgentTitleEvidence } from './agent-title-evidence'
export { isGeminiTerminalTitle } from './agent-title-core'
import {
  getPiCompatibleSyntheticAgentLabel,
  getPiCompatibleTitleBrand,
  isLegacyPiCompatibleTitle
} from './providers/pi-compatible-synthetic-title'
import { resolveCanonicalPaneAgentIdentity } from '../identity/pane-agent-identity-adapter'
import { memoizeTitleClassification } from './terminal-title-classification-memo'
import type { TerminalAgent } from '../identity/terminal-agent'

export const CLAUDE_IDLE = '\u2733'

export function containsBrailleSpinner(title: string): boolean {
  for (const char of title) {
    const codePoint = char.codePointAt(0)
    if (codePoint !== undefined && codePoint >= 0x2800 && codePoint <= 0x28ff) {
      return true
    }
  }
  return false
}

export function isPiAgentTitle(title: string): boolean {
  return isLegacyPiCompatibleTitle(title)
}

export const isClaudeAgent: (title: string) => boolean = () => false

export function isClaudeManagementTitle(_title: string): boolean {
  return false
}

function computeAgentLabel(title: string): string | null {
  const piBrand = getPiCompatibleTitleBrand(title)
  if (piBrand === 'Pi') {
    return 'Pi'
  }
  const piSynthetic = getPiCompatibleSyntheticAgentLabel(title)
  if (piSynthetic === 'Pi') {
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

const TITLE_LABEL_TO_AGENT: Partial<Record<string, TerminalAgent>> = {
  Pi: 'pi'
}

export function resolveTerminalTitleAgentType(title: string): TerminalAgent | null {
  const label = getAgentLabel(title)
  const parsed = label ? (TITLE_LABEL_TO_AGENT[label] ?? null) : null
  return resolveCanonicalPaneAgentIdentity({
    title,
    uncoveredFallback: { agent: parsed, titleOnly: false }
  }).agent
}

function computeExplicitTerminalTitleAgentType(title: string): TerminalAgent | null {
  return collectExplicitAgentTitleEvidence(title).agent
}

export const resolveExplicitTerminalTitleAgentType: (title: string) => TerminalAgent | null =
  memoizeTitleClassification(computeExplicitTerminalTitleAgentType)

export const resolveTerminalTitlePolicyAgentType: (title: string) => TerminalAgent | null =
  memoizeTitleClassification(resolveTerminalTitleAgentType)
