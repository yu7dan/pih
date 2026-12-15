// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: conv-aura.js (session state to aura phase/optics)

import {
  AURA_COMPLETE_MS,
  AURA_ERROR_MS,
  computeAuraOptics,
  type AuraOptics,
  type AuraPhase,
  type AuraSessionState,
  type AuraStyle
} from './aura'

export function sessionToAuraPhase(state: AuraSessionState): AuraPhase {
  if (state === 'working') {
    return 'running'
  }
  if (state === 'needs-input') {
    return 'awaiting-decision'
  }
  if (state === 'error') {
    return 'error-halted'
  }
  if (state === 'done') {
    return 'complete'
  }
  return 'idle'
}

/** Deterministic final-state optics for reduced-motion/reduced-effects static frames. */
export function stillAuraOptics(
  sessionState: AuraSessionState,
  dark: boolean,
  style: AuraStyle
): AuraOptics {
  const phase = sessionToAuraPhase(sessionState)
  const phaseAt =
    phase === 'complete' ? -AURA_COMPLETE_MS : phase === 'error-halted' ? -AURA_ERROR_MS : 0
  return computeAuraOptics(phase, phaseAt, 0, dark, sessionState === 'working', style)
}
