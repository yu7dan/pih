/** A usage-limited chat's automatic continue, as the host publishes it on the status summary. */
export type AgentSessionUsageLimitContinue = {
  turnItemId: string
  resetsAt: number
  continueAt?: number
  switchResetAt?: number
  limitedAccount?: string
  limitedAccountMethod?: string
  state: 'scheduled' | 'cancelled' | 'failed' | 'off'
}
