import type { AgentTokenCounts } from '../../../../shared/telemetry/schemas/telemetry-agent-token-usage-schema'

/** Tokens Orca worktrees used on one local calendar day. */
export type AgentTokenDay = AgentTokenCounts & { day: string }
