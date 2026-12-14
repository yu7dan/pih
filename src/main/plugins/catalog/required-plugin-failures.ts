export function recordRequiredPluginFailures(
  _profile: unknown,
  _pluginKeys: readonly string[] | undefined
): boolean {
  return false
}

export function takeRequiredPluginFailures(): { pluginKeys: readonly string[]; notify: boolean } {
  return { pluginKeys: [], notify: false }
}

export function getRequiredPluginFailureHeader(_identity: unknown): string | undefined {
  return undefined
}
