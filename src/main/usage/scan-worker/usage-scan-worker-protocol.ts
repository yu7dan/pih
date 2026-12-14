import type {
  UsageCacheSplitRequest,
  UsageCacheSplitResult
} from '../cache/usage-source-cache-file'

export type UsageScanWorkerProviderId = never

export type UsageScanWorkerRequestBody = { operation: 'splitCacheFile' } & UsageCacheSplitRequest

export type UsageScanWorkerRequest = UsageScanWorkerRequestBody & { id: number }

export type UsageScanWorkerValue = { operation: 'splitCacheFile' } & UsageCacheSplitResult

export type UsageScanWorkerResponse =
  | { id: number; ok: true; value: UsageScanWorkerValue }
  | { id: number; ok: false; error: string }

export type UsageScanWorkerProgress = { id: number; filesScanned: number }

export type UsageScanWorkerMessage = UsageScanWorkerResponse | UsageScanWorkerProgress

export function isUsageScanWorkerProgress(message: {
  id: number
}): message is UsageScanWorkerProgress {
  return 'filesScanned' in message
}
