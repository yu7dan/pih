// TEMP(wave2-integration): bridge shim for Track 2A non-Pi files — delete during Wave 2 merge
import type { JournalConnectorReplyOutcome } from '../../shared/agent-session/journal/journal-connector-reply'

export function outcomeSentence(
  _outcome: JournalConnectorReplyOutcome,
  hostName: string,
  _toolsRan?: boolean
): string {
  return `Done on ${hostName}.`
}
