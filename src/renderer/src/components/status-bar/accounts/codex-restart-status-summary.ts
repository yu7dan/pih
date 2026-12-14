export function summarizeCodexRestartStatus(_args: unknown): {
  staleTabCount: number
  staleSessionCount: number
  staleWorktreeCount: number
  stalePtyIds: string[]
} {
  return { staleTabCount: 0, staleSessionCount: 0, staleWorktreeCount: 0, stalePtyIds: [] }
}
