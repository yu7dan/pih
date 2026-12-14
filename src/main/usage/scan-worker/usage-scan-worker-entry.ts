import { parentPort } from 'node:worker_threads'
import type {
  UsageScanWorkerRequest,
  UsageScanWorkerResponse,
  UsageScanWorkerValue
} from './usage-scan-worker-protocol'
import { splitUsageCacheFile } from '../cache/usage-source-cache-file'
import { installWorkerSendLedger } from '../../worker-threads/worker-send-ledger'

installWorkerSendLedger('orca-usage-scan')

if (!parentPort) {
  throw new Error('Usage scan worker must run with a parent port.')
}
const port = parentPort

async function runRequest(request: UsageScanWorkerRequest): Promise<UsageScanWorkerValue> {
  return {
    operation: 'splitCacheFile',
    ...(await splitUsageCacheFile(request))
  }
}

async function handleRequest(request: UsageScanWorkerRequest): Promise<UsageScanWorkerResponse> {
  try {
    return {
      id: request.id,
      ok: true,
      value: await runRequest(request)
    }
  } catch (err) {
    return { id: request.id, ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

port.on('message', (request: UsageScanWorkerRequest) => {
  void handleRequest(request).then((response) => {
    try {
      port.postMessage(response)
    } catch {
      port.postMessage({
        id: request.id,
        ok: false,
        error: 'Usage scan worker result could not be serialized.'
      })
    }
  })
})
