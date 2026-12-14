import type { AgentTokenUsageDaily } from './reporting/token-usage/agent-token-usage'
import type { UsageWorktreeRef } from './worktree-attribution/usage-worktree-metadata'

export type UsageWorktreeCatalog = {
  repoIds: string[]
  worktreesByRepo: [string, UsageWorktreeRef[]][]
}

export type UsageTelemetryHost = {
  isEnabled(): Promise<boolean>
  capture(totals: AgentTokenUsageDaily): Promise<boolean>
}

export type UsageStoreHost = {
  signal: AbortSignal
  userDataPath: string
  readCatalog(): Promise<UsageWorktreeCatalog>
  claudeProfileDirs(): Promise<string[]>
  openCodeAccountDataDirs(): Promise<string[]>
  telemetry: UsageTelemetryHost
}
