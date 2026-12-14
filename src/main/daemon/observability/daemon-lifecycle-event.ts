export type DaemonReplaceReason = string
export type DaemonRetireReason = string

export function trackDaemonReplaced(
  _reason: DaemonReplaceReason,
  _liveSessionCount: number | null
): void {}

export function trackDaemonRetired(_reason: DaemonRetireReason): void {}
