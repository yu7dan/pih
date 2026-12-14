import type { AccountUsageUpdate } from '../../../shared/agent-usage/rate-limits/rate-limit-usage-updates'
import type {
  AntigravityTargetUsageRead,
  ClaudeRateLimitResetResult,
  CodexRateLimitResetResult,
  RateLimitRuntimeTarget,
  RateLimitState,
  RuntimeTargetUsageProvider,
  RuntimeTargetUsageRead,
  UseClaudeResetGrantRequest
} from '../../../shared/agent-usage/rate-limits/rate-limit-types'

export type RateLimitsApi = {
  get: () => Promise<RateLimitState>
  refresh: (displayedAccounts?: readonly RuntimeTargetUsageProvider[]) => Promise<RateLimitState>
  refreshOnOwnerReturn: () => Promise<void>
  refreshCodexForTarget: (target: RateLimitRuntimeTarget) => Promise<RateLimitState>
  consumeCodexResetCredit: () => Promise<CodexRateLimitResetResult>
  useClaudeResetGrant: (request: UseClaudeResetGrantRequest) => Promise<ClaudeRateLimitResetResult>
  refreshClaudeForTarget: (target: RateLimitRuntimeTarget) => Promise<RateLimitState>
  fetchInactiveClaudeAccounts: (nativeChatPreview?: boolean, force?: boolean) => Promise<void>
  fetchInactiveCodexAccounts: (force?: boolean) => Promise<void>
  refreshGrok: () => Promise<RateLimitState>
  refreshKimi: () => Promise<RateLimitState>
  refreshCursor: () => Promise<RateLimitState>
  refreshCopilot: () => Promise<RateLimitState>
  refreshOpenCodeGo: () => Promise<RateLimitState>
  refreshZcode: () => Promise<RateLimitState>
  refreshDeepSeek: () => Promise<RateLimitState>
  refreshAntigravity: () => Promise<RateLimitState>
  readUsageForRuntimeTarget: (
    target: RateLimitRuntimeTarget,
    providers: RuntimeTargetUsageProvider[],
    explicit?: boolean
  ) => Promise<RuntimeTargetUsageRead | null>
  readAntigravityUsageForTarget: (
    target: RateLimitRuntimeTarget,
    explicit?: boolean
  ) => Promise<AntigravityTargetUsageRead | null>
  onUpdate: (callback: (state: RateLimitState) => void) => () => void
  onUsageUpdate?: (callback: (updates: AccountUsageUpdate[]) => void) => () => void
}
