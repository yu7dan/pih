import { createMessageGraphSessionResumeState } from '../scanners/session-scanner-graph-parsers'
import { isOrcaJournalSessionPath } from '../../../shared/ai-vault/session-display/orca-journal-session-path'
import type { ResumableSessionParseState, SessionFileCandidate } from '../session-scanner-types'
import type { TranscriptMessageSink } from '../transcripts/session-transcript-consumers'

export function resumableStateFactoryFor(
  candidate: SessionFileCandidate
): ((messages: TranscriptMessageSink) => ResumableSessionParseState) | null {
  if (isOrcaJournalSessionPath(candidate.file.path)) {
    return null
  }
  switch (candidate.agent) {
    case 'pi':
      return (messages) => createMessageGraphSessionResumeState('pi', candidate.file, messages)
    default:
      return null
  }
}
