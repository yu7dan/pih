export function hostCooldownAccountKey(
  provider: string,
  accountId: string | null,
  _coveredBySystemDefault = false
): string {
  return accountId === null ? `system-default:${provider}` : accountId
}
