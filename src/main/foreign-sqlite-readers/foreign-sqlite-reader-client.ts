import type { WorkerThreadFactory } from '../worker-threads/worker-thread-transport'
import {
  ForeignSqliteReaderLane,
  type ForeignSqliteReaderLaneSettings
} from './foreign-sqlite-reader-lane'
import {
  browserHistoryReadFailure,
  parseBrowserHistoryReadResult,
  type BrowserHistorySqliteFormat,
  type BrowserHistorySqliteReadResult
} from './browser-history-result'
import type { ForeignSqliteReaderKind } from './foreign-sqlite-reader-protocol'

const READ_TIMEOUT_MS: Record<ForeignSqliteReaderKind, number> = {
  browserHistory: 20_000
}

const DEFAULT_IDLE_TEARDOWN_MS: Record<ForeignSqliteReaderKind, number> = {
  browserHistory: 30_000
}

export class ForeignSqliteReaderClient {
  private readonly browserHistory: ForeignSqliteReaderLane<BrowserHistorySqliteReadResult>

  constructor(options: {
    workerFactory: WorkerThreadFactory
    log?: (message: string) => void
    timeoutMs?: number
    idleTeardownMs?: Partial<Record<ForeignSqliteReaderKind, number>>
  }) {
    const settings = (kind: ForeignSqliteReaderKind): ForeignSqliteReaderLaneSettings => ({
      workerFactory: options.workerFactory,
      log: options.log ?? ((message: string) => console.warn(message)),
      timeoutMs: options.timeoutMs ?? READ_TIMEOUT_MS[kind],
      idleTeardownMs: options.idleTeardownMs?.[kind] ?? DEFAULT_IDLE_TEARDOWN_MS[kind]
    })
    this.browserHistory = new ForeignSqliteReaderLane(
      'browserHistory',
      parseBrowserHistoryReadResult,
      browserHistoryReadFailure,
      settings('browserHistory')
    )
  }

  dispose(): void {
    this.browserHistory.dispose()
  }

  readBrowserHistory(
    dbPath: string,
    format: BrowserHistorySqliteFormat
  ): Promise<BrowserHistorySqliteReadResult> {
    const key = JSON.stringify([format, dbPath])
    return this.browserHistory.read(key, (id) => ({
      id,
      kind: 'browserHistory',
      dbPath,
      format
    }))
  }
}
