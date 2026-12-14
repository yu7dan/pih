import { titleHasAgentName } from './agent-name-token-match'
import { stripLeadingAgentTitleDecorationOrEmpty } from './agent-title-decoration'
import type { TerminalAgent } from '../identity/terminal-agent'
import { TUI_AGENT_DISPLAY_NAMES } from '../../agent-launch/catalog/tui-agent-display-names'

const NAME_TOKENS: readonly (readonly [string, TerminalAgent])[] = []
const PATTERN_NAMES: readonly (readonly [RegExp, TerminalAgent])[] = []
const DISPLAY_LABELS: readonly (readonly [string, TerminalAgent])[] = [
  [TUI_AGENT_DISPLAY_NAMES.pi.toLowerCase(), 'pi']
]
const WINDOWS_LAUNCHER_SUFFIX_RE = /\.(?:exe|cmd|bat|ps1)$/i
const RESERVED_OWNER_IDS: ReadonlyMap<string, TerminalAgent> = new Map([['pi', 'pi']])

export function namesIn(text: string): TerminalAgent[] {
  const found = new Set<TerminalAgent>()
  for (const [token, agent] of NAME_TOKENS) {
    if (titleHasAgentName(text, token)) {
      found.add(agent)
    }
  }
  for (const [pattern, agent] of PATTERN_NAMES) {
    if (pattern.test(text)) {
      found.add(agent)
    }
  }
  return [...found]
}

function stripBareNameDecoration(text: string): string {
  return text
    .trim()
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N}]+$/u, '')
}

function agentForBareName(text: string): TerminalAgent | null {
  const trimmed = text.trim()
  if (!trimmed || /[\\/]/.test(trimmed)) {
    return null
  }
  const stripped = stripBareNameDecoration(trimmed)
  const normalized = stripped.toLowerCase()
  const label = DISPLAY_LABELS.find(([value]) => value === normalized)
  if (label) {
    return label[1]
  }
  const bareToken = stripped.replace(WINDOWS_LAUNCHER_SUFFIX_RE, '')
  const names = namesIn(bareToken)
  return names.length === 1 && /^[\p{L}\p{N}]+$/u.test(bareToken) ? names[0] : null
}

export function agentForWholeTitle(text: string): TerminalAgent | null {
  const trimmed = text.trim()
  if (!trimmed || /[\\/]/.test(trimmed)) {
    return null
  }
  const stripped = stripBareNameDecoration(trimmed)
  const normalized = stripped.toLowerCase()
  const label = DISPLAY_LABELS.find(([value]) => value === normalized)
  if (label) {
    return label[1]
  }
  if (!WINDOWS_LAUNCHER_SUFFIX_RE.test(stripped)) {
    return null
  }
  return agentForBareName(stripped)
}

export function agentForOwnerSuffix(text: string): TerminalAgent | null {
  const normalized = text.trim().toLowerCase()
  return RESERVED_OWNER_IDS.get(normalized) ?? agentForBareName(text)
}

const NATIVE_PAYLOAD_RE = /(?::\s+[\s\S]*|\s*[\u2013\u2014]\s*[\s\S]*)$/
const NATIVE_STATUS_RE =
  /(?:\s+(?:(?:ready|idle|done|working|thinking|running|waiting|permission)|\[(?:ready|idle|done|working|thinking|running|waiting|permission)\])|\s+-\s+action required)$/i

export function agentForNamedTitlePrefix(text: string): TerminalAgent | null {
  const undecorated = stripLeadingAgentTitleDecorationOrEmpty(text).trim()
  const match = NATIVE_PAYLOAD_RE.exec(undecorated)
  return match ? agentForNativeName(undecorated.slice(0, match.index)) : null
}

export function isNeutralAgentTitleWrapper(header: string): boolean {
  const lexical = header.trimStart()
  if (stripLeadingAgentTitleDecorationOrEmpty(lexical) !== lexical) {
    return false
  }
  const trimmed = lexical.trim()
  return (
    !trimmed.includes(':') ||
    /^(?:[^\s@:[\]]+@(?:\[[^\]]+\]|[^\s:]+)|\[[^\]\s]+@[^\]\s]+\]):\s*(?:[~/]|[A-Za-z]:[\\/])/.test(
      trimmed
    ) ||
    /^[A-Za-z]:[\\/]/.test(trimmed)
  )
}

export function agentForNativeFrame(text: string): TerminalAgent | null {
  const undecorated = stripLeadingAgentTitleDecorationOrEmpty(text).trim()
  const frameName = NATIVE_PAYLOAD_RE.test(undecorated)
    ? undecorated.replace(NATIVE_PAYLOAD_RE, '')
    : undecorated.replace(NATIVE_STATUS_RE, '')
  if (!frameName || /[|>\\/]/.test(frameName)) {
    return null
  }
  return agentForNativeName(frameName)
}

function agentForNativeName(text: string): TerminalAgent | null {
  const agent = agentForBareName(text)
  return agent &&
    (NAME_TOKENS.some(([, native]) => native === agent) ||
      PATTERN_NAMES.some(([, native]) => native === agent))
    ? agent
    : null
}

export function agentForShellCommand(text: string): TerminalAgent | null {
  if (text.trim() !== stripLeadingAgentTitleDecorationOrEmpty(text) || /[|>]/.test(text)) {
    return null
  }
  const command = /^(\S+)\s+(?!\[)\S[\s\S]*$/.exec(text.trim())
  return command ? agentForNativeName(command[1]) : null
}

export function namesConsumedByAnchoredLabels(
  segments: readonly string[],
  anchoredNames: ReadonlySet<TerminalAgent>
): Set<TerminalAgent> {
  const consumed = new Set<TerminalAgent>()
  for (const segment of segments) {
    const normalized = stripBareNameDecoration(segment).toLowerCase()
    const label = DISPLAY_LABELS.find(([value]) => value === normalized)
    if (label && anchoredNames.has(label[1])) {
      for (const name of namesIn(label[0])) {
        consumed.add(name)
      }
    }
  }
  return consumed
}
