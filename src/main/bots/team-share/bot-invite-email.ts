export type BotInviteEmail = { to: string; agentName: string }

export type BotInviteCloudCall = <T>(
  operation: (accessToken: string, apiBaseUrl: string) => Promise<T>
) => Promise<{ status: 'ok'; value: T } | { status: 'reconnect-required' }>

export async function postBotInvite(
  _apiBaseUrl: string,
  _accessToken: string,
  _invite: BotInviteEmail,
  _fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  return false
}

export async function sendBotInviteEmail(
  _call: BotInviteCloudCall | null,
  _invite: BotInviteEmail
): Promise<boolean> {
  return false
}
