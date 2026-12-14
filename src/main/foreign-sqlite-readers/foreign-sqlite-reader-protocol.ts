// Keep this Electron-free so both worker and main-process clients can import it.

import type { BrowserHistorySqliteFormat } from './browser-history-result'

type BrowserHistoryRequest = {
  id: number
  kind: 'browserHistory'
  dbPath: string
  format: BrowserHistorySqliteFormat
}

export type ForeignSqliteReaderRequest = BrowserHistoryRequest

export type ForeignSqliteReaderKind = ForeignSqliteReaderRequest['kind']

export type ForeignSqliteReaderResponse =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; error: string }
