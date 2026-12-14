import type { AiVaultScanIssue } from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { aiVaultScanIssueText } from '../../../../shared/ai-vault/scanning/ai-vault-scan-issue-copy'
import { errorMessage } from '../../../../shared/errors/error-message'
import SyncDatabase from '../../../sqlite/sync-database'
import type {
  TranscriptMessageSink,
  TranscriptMessage
} from '../../transcripts/session-transcript-consumers'
import type { OrcaJournalCaptureValue } from './orca-journal-sqlite-protocol'

export const ORCA_JOURNAL_CAPTURE_RECORD_LIMIT = 50_000
const MAX_CAPTURE_TEXT_BYTES = 16 * 1024 * 1024

export function tableExists(db: SyncDatabase, name: string): boolean {
  const row = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1")
    .get(name)
  return row !== undefined
}

export function readOrcaJournalDatabase<T>(args: {
  dbPath: string
  read: (db: SyncDatabase) => T
}): T {
  const db = new SyncDatabase(args.dbPath, { readonly: true, fileMustExist: true })
  try {
    db.pragma('busy_timeout = 2000')
    return args.read(db)
  } finally {
    db.close()
  }
}

export function orcaJournalDatabaseScanIssue(dbPath: string, error: unknown): AiVaultScanIssue {
  return {
    agent: 'pi',
    kind: 'scope',
    path: dbPath,
    ...aiVaultScanIssueText('orcaJournalScanIncomplete', { detail: errorMessage(error) })
  }
}

export function captureWithTextBudget<T>(
  label: string,
  run: (sink: TranscriptMessageSink) => T
): { result: T; messages: TranscriptMessage[]; incomplete: boolean } {
  const messages: TranscriptMessage[] = []
  let bytes = 0
  let incomplete = false
  const sink: TranscriptMessageSink = {
    active: true,
    push: (message) => {
      bytes += Buffer.byteLength(message.text, 'utf8')
      if (bytes > MAX_CAPTURE_TEXT_BYTES) {
        incomplete = true
        throw new Error(`${label} capture exceeded ${MAX_CAPTURE_TEXT_BYTES} bytes.`)
      }
      messages.push(message)
    },
    markIncomplete: () => {
      incomplete = true
    }
  }
  const result = run(sink)
  return { result, messages, incomplete }
}

export function parseOrcaJournalCaptureValue(value: unknown): OrcaJournalCaptureValue {
  if (typeof value !== 'object' || value === null || !('messages' in value)) {
    throw new Error('Unexpected Orca journal capture payload.')
  }
  return value as OrcaJournalCaptureValue
}
