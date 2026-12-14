import type { ProviderRateLimits } from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'

export type WslProviderSelection = { claude?: string | null; codex?: string | null }

export type WslProviderUsageEntry = {
  usage:
    | { kind: 'pending' }
    | { kind: 'failed'; reason: string }
    | { kind: 'value'; reading: ProviderRateLimits | null }
  expiresAt?: number
}

export function wslProviderUsageKey(..._parts: unknown[]): string {
  return 'wsl-usage'
}

export function isUnattributedRetryPending(_entry?: WslProviderUsageEntry | null): boolean {
  return false
}

export function readWslProviderUsage(_key: string | null): WslProviderUsageEntry | null {
  return null
}

export function requestWslOwnerUsage(
  _distro: string,
  _selection: WslProviderSelection,
  _force?: boolean
): Promise<unknown> {
  return Promise.resolve()
}

export function subscribeWslOwnerUsage(_key: string, _listener: () => void): () => void {
  return () => {}
}
