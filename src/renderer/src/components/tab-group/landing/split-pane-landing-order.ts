/** Pi-first landing ordering: Pi leads, the real terminal stays reachable but secondary. */
export const LANDING_PI_ACTION_ID = 'pi' as const
export const LANDING_TERMINAL_ACTION_ID = 'terminal' as const
const SECONDARY_LANDING_ACTION_IDS: ReadonlySet<string> = new Set([LANDING_TERMINAL_ACTION_ID])

export function isSecondaryLandingAction(id: string): boolean {
  return SECONDARY_LANDING_ACTION_IDS.has(id)
}

/**
 * Orders landing rows Pi-first and keeps the on-demand terminal row last.
 * Unknown ids keep their incoming order between the primary rows and the secondary rows.
 */
export function orderLandingActions<T extends { id: string }>(actions: readonly T[]): T[] {
  const primary = actions.filter(
    (action) => action.id !== LANDING_PI_ACTION_ID && !isSecondaryLandingAction(action.id)
  )
  const pi = actions.find((action) => action.id === LANDING_PI_ACTION_ID)
  const secondary = actions.filter((action) => isSecondaryLandingAction(action.id))
  return [...(pi ? [pi] : []), ...primary, ...secondary]
}
