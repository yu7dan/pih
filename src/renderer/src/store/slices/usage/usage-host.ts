import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { callRuntimeRpc } from '../../../runtime/rpc/calls/runtime-rpc-call'
import { createRuntimeUsageProviderApi } from '../../../runtime/usage-analytics/runtime-usage-provider-api'

type UsageProviderKey = 'claudeUsage' | 'codexUsage' | 'openCodeUsage' | 'museUsage'

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Identifies the host whose usage Stats & Usage shows. */
export function usageHostKey(target: RuntimeClientTarget): string {
  return target.kind === 'environment' ? `environment:${target.environmentId}` : 'local'
}

/** A host's usage is computed by its own backend and answered over runtime RPC. */
export function usageApiForHost<Key extends UsageProviderKey>(
  target: RuntimeClientTarget,
  key: Key
): any {
  return createRuntimeUsageProviderApi(
    (method, params, timeoutMs) => callRuntimeRpc(target, method, params, { timeoutMs }),
    key
  )
}
