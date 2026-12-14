import { UsageScanRequestScheduler } from '../usage-scan-request-scheduler'
import type { WorkerThreadFactory } from '../../worker-threads/worker-thread-transport'
import type { UsageScanWorkerRequestBody, UsageScanWorkerValue } from './usage-scan-worker-protocol'
import type {
  UsageCacheSplitRequest,
  UsageCacheSplitResult
} from '../cache/usage-source-cache-file'
import { createUsageScanWorkerTransport } from './usage-scan-worker-cache-cleanup'

export const USAGE_SCAN_NO_PROGRESS_TIMEOUT_MS = 10 * 60_000
export const IDLE_TEARDOWN_MS = 60_000
export const MAX_CONSECUTIVE_DEATHS = 3

export class UsageScanWorkerUnavailableError extends Error {}

export class UsageScanWorkerClient {
  private readonly queue: UsageScanRequestScheduler

  constructor(options: { workerFactory: WorkerThreadFactory; log?: (message: string) => void }) {
    const log = options.log ?? ((message: string) => console.warn(message))
    this.queue = new UsageScanRequestScheduler({
      factory: () => createUsageScanWorkerTransport(options.workerFactory),
      idleTeardownMs: IDLE_TEARDOWN_MS,
      maxConsecutiveDeaths: MAX_CONSECUTIVE_DEATHS,
      createUnavailableError: (message) => new UsageScanWorkerUnavailableError(message),
      onUnavailable: (err) =>
        log(`[usage-scan] worker unavailable; usage scans will report an error. ${message(err)}`)
    })
  }

  async dispose(): Promise<void> {
    this.queue.dispose()
    await this.queue.retired()
  }

  async splitCacheFile(request: UsageCacheSplitRequest): Promise<UsageCacheSplitResult> {
    const value = await this.dispatch({ operation: 'splitCacheFile', ...request })
    return {
      reportText: value.reportText,
      migrated: value.migrated,
      ...(value.reportIntegrityVerified === undefined
        ? {}
        : { reportIntegrityVerified: value.reportIntegrityVerified })
    }
  }

  private async dispatch(body: UsageScanWorkerRequestBody): Promise<UsageScanWorkerValue> {
    const response = await this.queue.dispatch(body, USAGE_SCAN_NO_PROGRESS_TIMEOUT_MS)
    if (!response.ok) {
      throw new Error(response.error)
    }
    return response.value
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
