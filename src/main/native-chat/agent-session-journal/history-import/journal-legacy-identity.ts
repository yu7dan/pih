import type { AgentType } from '../../../../shared/agent-status/contracts/agent-status-types'
import type { AgentJournalItemIdentity } from '../../../../shared/agent-session/journal/agent-session-journal-identity'

export type LegacyIdentityTracker = {
  /** Observe every raw line, including discarded ones, to keep decoder identities aligned. */
  identify(line: string, lineIndex: number): AgentJournalItemIdentity
}

export function createLegacyIdentityTracker(input: {
  transcriptAgent: string
  agent: AgentType
  sessionId: string
}): LegacyIdentityTracker {
  return {
    identify: (line, index) => ({
      provider: 'legacy',
      agent: input.agent,
      sessionId: input.sessionId,
      recordId: legacyRecordId(line, index)
    })
  }
}

function legacyRecordId(line: string, lineIndex: number): string {
  const record = parseRecord(line)
  const payload = record?.payload
  const id =
    stringField(payload, 'id') ?? stringField(record, 'id') ?? stringField(record, 'uuid')
  return id ?? `#${lineIndex}`
}

function parseRecord(line: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(line)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function stringField(source: unknown, key: string): string | null {
  if (!source || typeof source !== 'object') {
    return null
  }
  const value = (source as Record<string, unknown>)[key]
  return typeof value === 'string' && value ? value : null
}
