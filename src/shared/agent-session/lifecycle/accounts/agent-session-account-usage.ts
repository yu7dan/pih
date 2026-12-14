import type { AgentSessionRecord } from '../agent-session-record'
import type { ProviderRateLimits } from '../../../agent-usage/rate-limits/rate-limit-types'

export type AgentSessionUsageAccount =
  | { kind: 'managed'; email: string; displayName?: string }
  | { kind: 'system' }
  | { kind: 'shared'; email?: string }

export type AgentSessionAccountUsage =
  | {
      status: 'ok'
      account: AgentSessionUsageAccount
      rateLimits: ProviderRateLimits
      reset?: {
        available: number
        expiresAt?: number | null
        expectedScope: string
      }
    }
  | { status: 'unsupported'; reason: 'codexVersion' | 'apiKeyAuth' }
  | { status: 'failed' }

export function supportsSessionAccountUsage(
  _record: Pick<AgentSessionRecord, 'provider' | 'location'> | undefined | null
): boolean {
  return false
}
