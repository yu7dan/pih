import type { BrowserWindow } from 'electron'
import type {
  ProviderRateLimits,
  RateLimitState
} from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import { createEmptyRateLimitState } from '../../../shared/agent-usage/rate-limits/rate-limit-state-factory'
import type { AccountUsageUpdate } from '../../../shared/agent-usage/rate-limits/rate-limit-usage-updates'

export type AccountStreamUsage = { rateLimits: RateLimitState; usageRevision: number }

export type AccountUsageChangeListener = (
  updates: AccountUsageUpdate[],
  legacy: RateLimitState,
  usageRevision: number
) => void

export class RateLimitService {
  private readonly stateListeners = new Set<(state: AccountStreamUsage) => void>()
  private readonly usageListeners = new Set<AccountUsageChangeListener>()

  start(_options?: { fetchImmediately?: boolean }): void {}

  stop(): void {
    this.stateListeners.clear()
    this.usageListeners.clear()
  }

  attach(_window: BrowserWindow): void {}

  async getState(): Promise<RateLimitState> {
    return createEmptyRateLimitState()
  }

  async getStateForAccountStream(): Promise<AccountStreamUsage> {
    return { rateLimits: createEmptyRateLimitState(), usageRevision: 0 }
  }

  getAccountRefreshGenerations(): { claude: number; codex: number } {
    return { claude: 0, codex: 0 }
  }

  invalidateDeepSeekCredentialState(): void {}

  cachedUsageRevision(): number {
    return 0
  }

  cachedAntigravityAccounts(): RateLimitState['antigravityAccounts'] {
    return []
  }

  async refresh(
    _displayedAccounts?: readonly string[]
  ): Promise<RateLimitState> {
    return createEmptyRateLimitState()
  }

  async refreshIfStale(): Promise<RateLimitState> {
    return createEmptyRateLimitState()
  }

  async refreshOnOwnerReturn(): Promise<void> {}

  async readUsageForRuntimeTarget(
    _provider: 'claude' | 'codex',
    _target: unknown,
    _accountId?: string | null,
    _explicit?: boolean
  ): Promise<ProviderRateLimits | null> {
    return null
  }

  onStateChange(listener: (state: AccountStreamUsage) => void): () => void {
    this.stateListeners.add(listener)
    return () => {
      this.stateListeners.delete(listener)
    }
  }

  onUsageChange(listener: AccountUsageChangeListener): () => void {
    this.usageListeners.add(listener)
    return () => {
      this.usageListeners.delete(listener)
    }
  }
}
