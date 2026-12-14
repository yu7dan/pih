export type AppRailAutoHideSource = 'handle' | 'menu' | 'shortcut' | 'settings'

export function trackAppRailAutoHideToggled(
  _autoHide: boolean,
  _source: AppRailAutoHideSource
): void {}
