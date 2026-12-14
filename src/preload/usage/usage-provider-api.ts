import type {
  BackendConnectionListener,
  BackendConnectionPurpose
} from '../../shared/backend/backend-service-contract'

export type UsageRangeArgs = { scope: string; range: string }

export type UsageProviderApi = {
  onConnectionChanged?: (listener: BackendConnectionListener) => () => void
  getScanState: (purpose?: BackendConnectionPurpose) => Promise<unknown>
  setEnabled: (args: { enabled: boolean }) => Promise<unknown>
  refresh: (args?: { force?: boolean }) => Promise<unknown>
  getSnapshot: (
    args: UsageRangeArgs & { limit?: number },
    purpose?: BackendConnectionPurpose
  ) => Promise<unknown>
  getSummary: (args: UsageRangeArgs) => Promise<unknown>
  getDaily: (args: UsageRangeArgs) => Promise<unknown>
  getBreakdown: (args: UsageRangeArgs & { kind: string }) => Promise<unknown>
  getRecentSessions: (args: UsageRangeArgs & { limit?: number }) => Promise<unknown>
}

export function createUsageProviderApi(
  ipc: {
    invoke(channel: string, args?: unknown, purpose?: BackendConnectionPurpose): Promise<unknown>
    onConnectionChanged?: (listener: BackendConnectionListener) => () => void
  },
  prefix: string
): UsageProviderApi {
  return {
    ...(ipc.onConnectionChanged ? { onConnectionChanged: ipc.onConnectionChanged } : {}),
    getScanState: (purpose?: BackendConnectionPurpose) =>
      purpose
        ? ipc.invoke(`${prefix}:getScanState`, undefined, purpose)
        : ipc.invoke(`${prefix}:getScanState`),
    setEnabled: (args: { enabled: boolean }) => ipc.invoke(`${prefix}:setEnabled`, args),
    refresh: (args?: { force?: boolean }) => ipc.invoke(`${prefix}:refresh`, args),
    getSnapshot: (args: UsageRangeArgs & { limit?: number }, purpose?: BackendConnectionPurpose) =>
      purpose
        ? ipc.invoke(`${prefix}:getSnapshot`, args, purpose)
        : ipc.invoke(`${prefix}:getSnapshot`, args),
    getSummary: (args: UsageRangeArgs) => ipc.invoke(`${prefix}:getSummary`, args),
    getDaily: (args: UsageRangeArgs) => ipc.invoke(`${prefix}:getDaily`, args),
    getBreakdown: (args: UsageRangeArgs & { kind: string }) =>
      ipc.invoke(`${prefix}:getBreakdown`, args),
    getRecentSessions: (args: UsageRangeArgs & { limit?: number }) =>
      ipc.invoke(`${prefix}:getRecentSessions`, args)
  }
}
