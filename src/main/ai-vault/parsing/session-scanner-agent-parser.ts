import type { AiVaultSession } from '../../../shared/ai-vault/contracts/ai-vault-types'
import { parseMessageGraphSessionFile } from '../scanners/session-scanner-graph-parsers'
import { splitOrcaJournalSessionPath } from '../../../shared/ai-vault/session-display/orca-journal-session-path'
import { parseOrcaJournalSession } from '../scanners/orca-journal/session-scanner-orca-journal-parser'
import type { SessionFileCandidate } from '../session-scanner-types'
import type { TranscriptMessageSink } from '../transcripts/session-transcript-consumers'
import type { SkippedTranscriptRecord } from '../transcripts/session-transcript-record-budget'

export async function parseAgentSessionFile(
  candidate: SessionFileCandidate,
  platform: NodeJS.Platform,
  messages?: TranscriptMessageSink,
  signal?: AbortSignal,
  _onSkippedRecords?: (records: SkippedTranscriptRecord[]) => void
): Promise<AiVaultSession | null> {
  const orcaJournal = splitOrcaJournalSessionPath(candidate.file.path)
  if (orcaJournal) {
    return parseOrcaJournalSession({
      ...orcaJournal,
      platform,
      messages,
      signal,
      folderWorkspacePathsById: candidate.folderWorkspacePathsById
    })
  }
  switch (candidate.agent) {
    case 'pi':
      return parseMessageGraphSessionFile('pi', candidate.file, platform, messages)
    default:
      return null
  }
}
