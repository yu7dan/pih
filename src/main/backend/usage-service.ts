import type { UsageStoreHost } from '../usage/usage-store-host'
import { stopUsageScanWorker } from '../usage/scan-worker/usage-scan-worker-spawn'

export function createUsageService(_host: UsageStoreHost) {
  let accepting = true
  const active = new Set<Promise<unknown>>()
  const ready = Promise.resolve()
  const stop = async (): Promise<void> => {
    accepting = false
    await ready
    await stopUsageScanWorker()
    await Promise.allSettled(active)
    await stopUsageScanWorker()
  }
  const dispatch = async (
    _method: string,
    _params: unknown,
    _privileged: boolean
  ): Promise<unknown> => {
    if (!accepting) {
      throw new Error('Usage service is stopping. Try again after Pih reconnects.')
    }
    throw new Error('This usage operation is not supported.')
  }
  return {
    ready,
    invoke(
      method: string,
      params: unknown,
      privileged: boolean,
      signal?: AbortSignal
    ): Promise<unknown> {
      const operation = ready.then(() => {
        signal?.throwIfAborted()
        return dispatch(method, params, privileged)
      })
      active.add(operation)
      void operation.finally(() => active.delete(operation)).catch(() => {})
      return operation
    },
    stop
  }
}
