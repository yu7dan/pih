import type { StatusBarItem } from '../../../../../shared/ui-chrome/ui-chrome-types'

export function useAvailableStatusBarToggles<T extends { id: StatusBarItem }>(
  toggles: readonly T[]
): T[] {
  return [...toggles]
}
