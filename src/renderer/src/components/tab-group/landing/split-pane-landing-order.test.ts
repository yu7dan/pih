import { describe, expect, it } from 'vitest'
import {
  LANDING_PI_ACTION_ID,
  LANDING_TERMINAL_ACTION_ID,
  isSecondaryLandingAction,
  orderLandingActions
} from './split-pane-landing-order'

describe('Pi-first landing ordering', () => {
  it('puts Pi first and the on-demand terminal last', () => {
    const ordered = orderLandingActions([
      { id: 'terminal' },
      { id: 'markdown' },
      { id: LANDING_PI_ACTION_ID },
      { id: 'browser' }
    ])
    expect(ordered.map((action) => action.id)).toEqual(['pi', 'markdown', 'browser', 'terminal'])
    expect(isSecondaryLandingAction(LANDING_TERMINAL_ACTION_ID)).toBe(true)
    expect(isSecondaryLandingAction(LANDING_PI_ACTION_ID)).toBe(false)
  })
})
