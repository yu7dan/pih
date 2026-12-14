import { z } from 'zod'

export type AgentTokenProvider = 'claude' | 'codex' | 'opencode' | 'muse'

export const agentTokenCountsSchema = z.object({
  input_tokens: z.number().int().nonnegative(),
  output_tokens: z.number().int().nonnegative(),
  cached_input_tokens: z.number().int().nonnegative(),
  cache_write_input_tokens: z.number().int().nonnegative()
})

export type AgentTokenCounts = z.infer<typeof agentTokenCountsSchema>

export type AgentTokenUsageDaily = AgentTokenCounts & {
  provider: AgentTokenProvider
  usage_day: string
}

/** Tokens Orca worktrees used on one local calendar day. */
export type AgentTokenDay = AgentTokenCounts & { day: string }
