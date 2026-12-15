/** Pure state mapping for the shared Shell command card (P3 contract, reused by P4 timeline). */

export type NativeChatShellCardStatus = 'running' | 'cancelled' | 'success' | 'failed'

export type NativeChatShellCardStateInput = {
  running: boolean
  cancelled?: boolean
  ok?: boolean
  exitCode?: number | null
}

export type NativeChatShellCardState = {
  status: NativeChatShellCardStatus
  running: boolean
  cancelled: boolean
  failed: boolean
}

export function resolveNativeChatShellCardState(
  input: NativeChatShellCardStateInput
): NativeChatShellCardState {
  if (input.running) {
    return { status: 'running', running: true, cancelled: false, failed: false }
  }
  if (input.cancelled) {
    return { status: 'cancelled', running: false, cancelled: true, failed: false }
  }
  const exitCode = input.exitCode ?? null
  const failed = input.ok === false || (exitCode !== null && exitCode !== 0)
  if (failed) {
    return { status: 'failed', running: false, cancelled: false, failed: true }
  }
  return { status: 'success', running: false, cancelled: false, failed: false }
}

/** Duration for a running or finished card; null when no timing is known. */
export function shellCardDurationMs(input: {
  startedAt?: number | null
  finishedAt?: number | null
  durationMs?: number | null
  now?: number
  running?: boolean
}): number | null {
  if (
    typeof input.durationMs === 'number' &&
    Number.isFinite(input.durationMs) &&
    input.durationMs >= 0
  ) {
    return input.durationMs
  }
  const startedAt = input.startedAt
  if (typeof startedAt !== 'number' || !Number.isFinite(startedAt)) {
    return null
  }
  const end = input.running
    ? (input.now ?? Date.now())
    : typeof input.finishedAt === 'number' && Number.isFinite(input.finishedAt)
      ? input.finishedAt
      : null
  if (end === null) {
    return null
  }
  return Math.max(0, end - startedAt)
}

/** `860ms`, `1.2s`, `1m 5s`; stable widths for the card's status meta. */
export function formatNativeChatShellDuration(
  durationMs: number | null | undefined
): string | null {
  if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0) {
    return null
  }
  if (durationMs < 1000) {
    return `${Math.round(durationMs)}ms`
  }
  if (durationMs < 60_000) {
    const seconds = (durationMs / 1000).toFixed(1)
    return `${seconds.endsWith('.0') ? seconds.slice(0, -2) : seconds}s`
  }
  const minutes = Math.floor(durationMs / 60_000)
  const seconds = Math.floor((durationMs % 60_000) / 1000)
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`
}

export type NativeChatShellCardCopyTarget = 'command' | 'log'

export function shellCardCopyText(
  target: NativeChatShellCardCopyTarget,
  input: { command: string; output?: string; error?: string }
): string {
  if (target === 'command') {
    return input.command
  }
  return [input.output, input.error].filter((part): part is string => Boolean(part)).join('\n')
}
