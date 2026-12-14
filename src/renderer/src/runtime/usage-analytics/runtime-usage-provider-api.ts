/* eslint-disable @typescript-eslint/no-explicit-any */
import type { UsageRangeArgs } from '../../../../preload/usage/usage-provider-api'

const USAGE_SCAN_TIMEOUT_MS = 10 * 60_000
const IMMEDIATE_USAGE_ACTIONS = new Set(['getScanState', 'getSnapshot', 'setEnabled'])

export type RuntimeUsageCaller = (
  method: string,
  params: unknown,
  timeoutMs?: number
) => Promise<unknown>

/** A host's usage, computed by the host that holds the transcripts and read over runtime RPC. */
export function createRuntimeUsageProviderApi(
  call: RuntimeUsageCaller,
  prefix: string
): any {
  const invoke = (method: string, params?: unknown) =>
    call(
      'usage.call',
      { method: `${prefix}:${method}`, params },
      IMMEDIATE_USAGE_ACTIONS.has(method) ? undefined : USAGE_SCAN_TIMEOUT_MS
    )
  return {
    getScanState: () => invoke('getScanState'),
    setEnabled: (args) => invoke('setEnabled', args),
    refresh: (args) => invoke('refresh', args),
    getSnapshot: (args: UsageRangeArgs & { limit?: number }) => invoke('getSnapshot', args),
    getSummary: (args) => invoke('getSummary', args),
    getDaily: (args) => invoke('getDaily', args),
    getBreakdown: (args) => invoke('getBreakdown', args),
    getRecentSessions: (args) => invoke('getRecentSessions', args)
  }
}
