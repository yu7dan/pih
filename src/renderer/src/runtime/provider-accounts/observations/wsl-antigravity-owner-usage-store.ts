import type {
  AntigravityAccountUsage,
  ProviderRateLimits
} from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'

export type WslAntigravityUsageEntry = {
  usage:
    | { kind: 'pending' }
    | { kind: 'failed'; reason: string }
    | { kind: 'value'; reading: ProviderRateLimits | null }
  accounts?: AntigravityAccountUsage[]
  expiresAt?: number
}

export function wslAntigravityOwnerKey(_distro: string): string {
  return 'wsl-antigravity-usage'
}

export function isWslAntigravitySwitchRetryPending(
  _entry?: WslAntigravityUsageEntry | null
): boolean {
  return false
}

export function readWslAntigravityOwnerUsage(
  _key: string | null
): WslAntigravityUsageEntry | null {
  return null
}

export function requestWslAntigravityOwnerUsage(
  _distro: string,
  _force?: boolean
): Promise<unknown> {
  return Promise.resolve()
}

export function subscribeWslAntigravityOwnerUsage(
  _key: string,
  _listener: () => void
): () => void {
  return () => {}
}

export function invalidateWslAntigravityOwnerUsage(..._args: unknown[]): void {}
