import type {
  ClaudeRateLimitAccountsState,
  CodexRateLimitAccountsState
} from '../../../../../shared/agent-accounts/managed-account-types'
import type { RateLimitState } from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

export type ProviderAccountsSnapshot = {
  claude: ClaudeRateLimitAccountsState
  codex: CodexRateLimitAccountsState
  rateLimits: RateLimitState | null
  failedProviders?: ('claude' | 'codex')[]
}

export type ProviderAccountsWatcher = { close: () => void }

export const REMOTE_ACCOUNT_MUTATION_TIMEOUT_MS = 30_000

export function getProviderAccountsOwnerKey(target: RuntimeClientTarget): string {
  return target.kind === 'local' ? 'local' : `environment:${target.environmentId}`
}

export function emptyClaudeAccountsState(): ClaudeRateLimitAccountsState {
  return { accounts: [], activeAccountId: null }
}

export function emptyCodexAccountsState(): CodexRateLimitAccountsState {
  return { accounts: [], activeAccountId: null }
}

export function watchProviderAccounts(
  _target: RuntimeClientTarget,
  _handlers: {
    onSnapshot: (snapshot: ProviderAccountsSnapshot) => void
    onError: (error: unknown) => void
    onClosedAfterSnapshot?: () => void
  }
): ProviderAccountsWatcher {
  return { close: () => {} }
}

export function renameUnsupportedOnOldHost(error: unknown, _hostLabel: string): Error {
  return error instanceof Error ? error : new Error(String(error))
}
