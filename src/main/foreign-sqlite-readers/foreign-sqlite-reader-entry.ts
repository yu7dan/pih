import { parentPort } from 'node:worker_threads'
import {
  isOrcaJournalSqliteRequest,
  type OrcaJournalSqliteRequest,
  type OrcaJournalSqliteResponse
} from '../ai-vault/scanners/orca-journal/orca-journal-sqlite-protocol'
import { handleOrcaJournalSqliteRequest } from '../ai-vault/scanners/orca-journal/session-scanner-orca-journal-sqlite-dispatch'
import { handleForeignSqliteReaderRequest } from './foreign-sqlite-reader-dispatch'
import type {
  ForeignSqliteReaderRequest,
  ForeignSqliteReaderResponse
} from './foreign-sqlite-reader-protocol'
import { installWorkerSendLedger } from '../worker-threads/worker-send-ledger'

installWorkerSendLedger('orca-foreign-sqlite-reader')

if (!parentPort) {
  throw new Error('Foreign SQLite reader worker must run with a parent port.')
}
const port = parentPort

type ReaderRequest = ForeignSqliteReaderRequest | OrcaJournalSqliteRequest

function handle(
  request: ReaderRequest
): Promise<ForeignSqliteReaderResponse | OrcaJournalSqliteResponse> {
  if (isOrcaJournalSqliteRequest(request)) {
    return Promise.resolve(handleOrcaJournalSqliteRequest(request))
  }
  return Promise.resolve(handleForeignSqliteReaderRequest(request))
}

port.on('message', (request: ReaderRequest) => {
  void handle(request).then((response) => {
    try {
      port.postMessage(response)
    } catch {
      port.postMessage({
        id: request.id,
        ok: false,
        error: 'Foreign SQLite reader result could not be serialized.'
      })
    }
  })
})
