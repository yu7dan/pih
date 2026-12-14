import { containsAgentSpinnerGlyph } from './agent-title-glyphs'
import {
  getPiCompatibleSyntheticAgentLabel,
  getPiCompatibleTitleBrand,
  isLegacyPiCompatibleTitle
} from './providers/pi-compatible-synthetic-title'
import {
  SYNTHETIC_AGENT_TITLE_AGENTS,
  SYNTHETIC_AGENT_TITLE_PROFILES
} from './synthetic-agent-title'
import type { TerminalAgent } from '../identity/terminal-agent'
import {
  agentForNativeFrame,
  agentForNamedTitlePrefix,
  isNeutralAgentTitleWrapper,
  agentForOwnerSuffix,
  agentForShellCommand,
  agentForWholeTitle,
  namesConsumedByAnchoredLabels,
  namesIn
} from './agent-title-name-anchoring'

export type AgentTitleEvidenceReason =
  | 'anchored'
  | 'vendor-marker'
  | 'conflicting-anchored-names'
  | 'conflicting-vendor-markers'
  | 'free-text-only'
  | 'no-evidence'

export type AgentTitleEvidence = {
  readonly vendorMarkers: readonly TerminalAgent[]
  readonly anchoredNames: readonly TerminalAgent[]
  readonly freeTextNames: readonly TerminalAgent[]
  readonly agent: TerminalAgent | null
  readonly reason: AgentTitleEvidenceReason
}

const OWNER_SUFFIX_RE = /\s-\s+([A-Za-z][\w-]*)\s*$/
const WRAPPER_SEPARATOR = ' | '
const MAX_WRAPPER_EVIDENCE_SEGMENTS = 8

function getEvidenceTitleSegments(title: string): string[] {
  const segments = [title]
  let separatorIndex = title.lastIndexOf(WRAPPER_SEPARATOR)
  while (separatorIndex >= 0 && segments.length < MAX_WRAPPER_EVIDENCE_SEGMENTS) {
    const wrapped = title.slice(separatorIndex + WRAPPER_SEPARATOR.length).trim()
    if (wrapped && !segments.includes(wrapped)) {
      segments.push(wrapped)
    }
    const previousSeparatorIndex = separatorIndex
    separatorIndex = title.lastIndexOf(WRAPPER_SEPARATOR, separatorIndex - 1)
    if (separatorIndex === previousSeparatorIndex) {
      break
    }
  }
  return segments
}

function agentForSyntheticTitle(text: string): TerminalAgent | null {
  const trimmed = text.trim()
  if (/[\\/]/.test(trimmed)) {
    return null
  }
  const normalized = trimmed.replace(/^[^\p{L}\p{N}]+/u, '').toLowerCase()
  for (const agent of SYNTHETIC_AGENT_TITLE_AGENTS) {
    const profile = SYNTHETIC_AGENT_TITLE_PROFILES[agent]
    const emittedLabels = [profile.permissionLabel, profile.idleLabel]
    if (profile.synthesizeWorkingTitle !== false) {
      if (
        profile.synthesizeTerminalTitle !== false &&
        containsAgentSpinnerGlyph(trimmed) &&
        normalized === profile.workingLabel.toLowerCase()
      ) {
        return agent
      }
    }
    if (
      profile.synthesizeTerminalTitle !== false &&
      emittedLabels.some((label) => normalized === label.toLowerCase())
    ) {
      return agent
    }
  }
  return null
}

function collectAnchoredNames(segments: readonly string[]): TerminalAgent[] {
  const anchored = new Set<TerminalAgent>()
  for (const segment of segments) {
    const suffix = OWNER_SUFFIX_RE.exec(segment)
    if (suffix) {
      const agent = agentForOwnerSuffix(suffix[1])
      if (agent) {
        anchored.add(agent)
      }
    }
    const bare = agentForWholeTitle(segment)
    if (bare) {
      anchored.add(bare)
    }
    const synthetic = agentForSyntheticTitle(segment)
    if (synthetic) {
      anchored.add(synthetic)
    }
    if (getPiCompatibleSyntheticAgentLabel(segment) === 'Pi') {
      anchored.add('pi')
    }
  }
  return [...anchored]
}

function observerFrameStart(title: string): number {
  let start = 0
  let boundary = title.indexOf(WRAPPER_SEPARATOR)
  while (boundary >= 0) {
    const header = title.slice(start, boundary + 1)
    const neutralWrapper = isNeutralAgentTitleWrapper(header)
    if (
      getPiCompatibleTitleBrand(header) === 'Pi' ||
      isLegacyPiCompatibleTitle(header) ||
      agentForNamedTitlePrefix(header) ||
      !neutralWrapper
    ) {
      break
    }
    start = boundary + WRAPPER_SEPARATOR.length
    boundary = title.indexOf(WRAPPER_SEPARATOR, start)
  }
  return start
}

function collectObserverAnchors(title: string): TerminalAgent[] {
  const anchored = new Set<TerminalAgent>()
  const suffix = OWNER_SUFFIX_RE.exec(title)
  const suffixAgent = suffix ? agentForOwnerSuffix(suffix[1]) : null
  if (suffixAgent) {
    anchored.add(suffixAgent)
  }
  const segment = title.slice(observerFrameStart(title)).trim()
  const piBrand = getPiCompatibleTitleBrand(segment)
  let agent: TerminalAgent | null
  if (piBrand === 'Pi' || isLegacyPiCompatibleTitle(segment)) {
    agent = 'pi'
  } else {
    agent =
      agentForNativeFrame(segment) ??
      agentForWholeTitle(segment) ??
      agentForSyntheticTitle(segment) ??
      (getPiCompatibleSyntheticAgentLabel(segment) === 'Pi' ? 'pi' : null) ??
      (!suffixAgent ? agentForShellCommand(segment) : null)
  }
  if (agent) {
    anchored.add(agent)
  }
  return [...anchored]
}

function collectTitleEvidence(title: string, nativeFrames: boolean): AgentTitleEvidence {
  const empty = { vendorMarkers: [], anchoredNames: [], freeTextNames: [] } as const
  if (!title.trim()) {
    return { ...empty, agent: null, reason: 'no-evidence' }
  }
  const segments = getEvidenceTitleSegments(title)
  const anchoredNames = nativeFrames
    ? collectObserverAnchors(title)
    : collectAnchoredNames(segments)
  const anchoredSet = new Set(anchoredNames)
  const anchoredLabelNames = namesConsumedByAnchoredLabels(segments, anchoredSet)
  const freeTextNames = namesIn(title).filter(
    (agent) => !anchoredSet.has(agent) && !anchoredLabelNames.has(agent)
  )
  const evidence = { vendorMarkers: [], anchoredNames, freeTextNames } as const

  if (anchoredNames.length === 1) {
    return { ...evidence, agent: anchoredNames[0], reason: 'anchored' }
  }
  if (anchoredNames.length > 1) {
    return { ...evidence, agent: null, reason: 'conflicting-anchored-names' }
  }
  return {
    ...evidence,
    agent: null,
    reason: freeTextNames.length > 0 ? 'free-text-only' : 'no-evidence'
  }
}

export function collectAgentTitleEvidence(title: string): AgentTitleEvidence {
  return collectTitleEvidence(title, false)
}

export function collectExplicitAgentTitleEvidence(title: string): AgentTitleEvidence {
  return collectTitleEvidence(title, true)
}
