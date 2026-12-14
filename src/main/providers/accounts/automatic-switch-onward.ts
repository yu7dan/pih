import type { HostUsageLimitCut } from '../../native-chat/agent-session-wire/recovery/structured-agent-session-usage-limit-chain'

export function signedOutCutFence(
  _launchedFence: number | undefined,
  limited: Omit<HostUsageLimitCut, 'chain'>
): number | undefined {
  return limited.signedOut?.fence ?? limited.fence
}

export function isSignedOutReSignInMove(
  _host: unknown,
  _id: string,
  _launchedFence: number | undefined,
  _limited: Omit<HostUsageLimitCut, 'chain'>
): boolean {
  return false
}

export function isSignedOutContinueAllowed(
  _host: unknown,
  _id: string,
  _cut: HostUsageLimitCut
): boolean {
  return true
}
