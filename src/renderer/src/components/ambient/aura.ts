// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: conv-aura.js (computeConvAuraOptics, conv aura phase machine)

export const AURA_HEIGHT_RATIO = 0.32
export const AURA_START_MS = 1150
export const AURA_COMPLETE_MS = 1400
export const AURA_IDLE_MS = 1200
export const AURA_DECISION_MS = 1600
export const AURA_DECISION_CLEAR_MS = 400
export const AURA_ERROR_MS = 900
export const AURA_LONG_THRESHOLD_MS = 15000
export const AURA_LONG_COMPLETE_MS = 1200
export const AURA_FOCUS_FADE_MS = 600

export type AuraPhase =
  | 'idle'
  | 'start'
  | 'running'
  | 'awaiting-decision'
  | 'decision-clear'
  | 'error-halted'
  | 'long-task-complete'
  | 'focus-fade'
  | 'complete'

export type AuraSessionState = 'idle' | 'working' | 'needs-input' | 'error' | 'done'
export type AuraStyle = 'subtle' | 'balanced' | 'vivid'

export type AuraOptics = {
  strength: number
  reach: number
  prism: number
  surge: number
  speed: number
  semantic: 'none' | 'awaiting-decision' | 'error-halted' | 'long-task-complete'
  frameMs: number
}

export type AuraState = {
  phase: AuraPhase
  phaseAt: number
  wasRunning: boolean
  runStartedAt: number
}

export type AuraAdvanceInput = {
  session: AuraSessionState
  now: number
  focused?: boolean
  reducedMotion?: boolean
}

export type AuraAdvanceResult = {
  state: AuraState
  phase: AuraPhase
  changed: boolean
  sleeping: boolean
}

const STYLE_DARK = {
  vivid: [0.7, 0.82, 0.94, 0.92, 0.98, 0.265, 0.298],
  balanced: [0.52, 0.63, 0.76, 0.86, 0.93, 0.23, 0.26],
  subtle: [0.34, 0.44, 0.58, 0.76, 0.84, 0.195, 0.222]
} as const

function scaleReach(reach: number): number {
  return Math.max(0.08, Math.min(0.98, Number(reach.toFixed(4))))
}

function fillOptics(
  out: AuraOptics,
  strength: number,
  reach: number,
  prism: number,
  surge: number,
  speed: number,
  semantic: AuraOptics['semantic'],
  frameMs: number
): AuraOptics {
  out.strength = strength
  out.reach = scaleReach(reach)
  out.prism = prism
  out.surge = surge
  out.speed = speed
  out.semantic = semantic
  out.frameMs = frameMs
  return out
}

export function computeAuraOptics(
  phase: AuraPhase,
  phaseAt: number,
  now: number,
  dark: boolean,
  wasRunning: boolean,
  style: AuraStyle = 'subtle',
  out?: AuraOptics
): AuraOptics {
  const result = out ?? ({} as AuraOptics)
  const table = dark ? (STYLE_DARK[style] ?? STYLE_DARK.subtle) : null
  const idleStrength = table ? table[0] : 0.52
  const runBase = table ? table[1] : 0.64
  const prismBase = table ? table[2] : 0.78
  const idlePrism = table ? table[3] : 0.26
  const runPrism = table ? table[4] : 0.7
  const idleReach = table ? table[5] : 0.16
  const runReach = table ? table[6] : 0.22
  const prog = (durationMs: number): number => {
    const value = (now - phaseAt) / durationMs
    return Math.min(1, Math.max(0, value))
  }
  const easeOut = (durationMs: number, power: number): number => 1 - (1 - prog(durationMs)) ** power
  const emit = (
    strength: number,
    reach: number,
    prism: number,
    surge: number,
    speed: number,
    semantic: AuraOptics['semantic'],
    frameMs: number
  ): AuraOptics =>
    fillOptics(
      result,
      strength,
      scaleReach(reach / AURA_HEIGHT_RATIO),
      prism,
      surge,
      speed,
      semantic,
      frameMs
    )

  if (phase === 'start') {
    const p = prog(AURA_START_MS)
    const s = Math.sin(p * Math.PI)
    const c = p > 0.5 && wasRunning
    const endS = c ? runBase : idleStrength
    const endR = c ? runReach : idleReach
    const endP = c ? runPrism : idlePrism
    const sE = p ** 2.4
    const eV = wasRunning ? 1.45 : 0.72
    return emit(
      endS + (prismBase - endS) * s,
      endR + (0.26 - endR) * s,
      endP + (0.74 - endP) * s,
      Number((0.5 * (1 - 0.32 * sE)).toFixed(4)),
      Number((1.95 - (1.95 - eV) * sE).toFixed(4)),
      'none',
      22
    )
  }
  if (phase === 'running') {
    return emit(
      runBase + (dark ? 0.035 : 0.045) * Math.sin(now * 0.0021),
      runReach,
      runPrism,
      0.025 * (1 + Math.sin(now * 0.0016)),
      1.45,
      'none',
      32
    )
  }
  if (phase === 'awaiting-decision') {
    const p = prog(AURA_DECISION_MS)
    const wave = p < 1 ? Math.sin(p * Math.PI * 2) * (1 - 0.35 * p) : 0
    const base = dark ? 0.22 : 0.42
    return emit(
      Math.max(0.08, base + (dark ? 0.045 : 0.065) * wave),
      0.18 + 0.025 * Math.max(0, wave),
      0.32,
      p < 1 ? Number((0.12 * wave).toFixed(4)) : 0,
      p < 1 ? 0.85 : 0,
      'awaiting-decision',
      36
    )
  }
  if (phase === 'decision-clear') {
    const e = easeOut(AURA_DECISION_CLEAR_MS, 2)
    return emit(
      (dark ? 0.22 : 0.42) * (1 - e),
      0.18 - 0.04 * e,
      0.24 * (1 - e),
      -0.14 * (1 - e),
      0.65 * (1 - e),
      'awaiting-decision',
      28
    )
  }
  if (phase === 'error-halted') {
    const e = easeOut(AURA_ERROR_MS, 2.2)
    return emit(
      (dark ? 0.26 : 0.46) * (1 - e),
      0.21 - 0.09 * e,
      0.36 * (1 - e),
      Number((-0.44 * (1 - e)).toFixed(4)),
      0.9 * (1 - 0.6 * e),
      'error-halted',
      28
    )
  }
  if (phase === 'long-task-complete') {
    const e = easeOut(AURA_LONG_COMPLETE_MS, 2.05)
    const startS = dark ? 0.36 : 0.62
    const holdS = dark ? 0.16 : 0.3
    return emit(
      startS + (holdS - startS) * e,
      0.24 + (0.17 - 0.24) * e,
      0.52 + (0.24 - 0.52) * e,
      Number((-0.48 * (1 - e * 0.92)).toFixed(4)),
      1.25 + (0.55 - 1.25) * e,
      'long-task-complete',
      28
    )
  }
  if (phase === 'focus-fade') {
    const e = easeOut(AURA_FOCUS_FADE_MS, 2)
    const holdS = dark ? 0.16 : 0.3
    return emit(
      holdS + (idleStrength - holdS) * e,
      0.17 + (0.16 - 0.17) * e,
      0.24 + (idlePrism - 0.24) * e,
      0,
      0.55 + (0.72 - 0.55) * e,
      'none',
      32
    )
  }
  if (phase === 'complete') {
    const e = easeOut(AURA_COMPLETE_MS, 2.1)
    const startS = dark ? 0.38 : 0.7
    return emit(
      startS + (idleStrength - startS) * e,
      0.24 + (0.16 - 0.24) * e,
      0.76 + (idlePrism - 0.76) * e,
      -0.36 * (1 - e * 0.85),
      1.45 + (0.72 - 1.45) * e,
      'none',
      28
    )
  }
  const idleWave = 0.65 * Math.sin(now * 0.00084) + 0.35 * Math.sin(now * 0.00051 + 1.3)
  return emit(
    idleStrength * (1 + (dark ? 0.048 : 0.056) * idleWave),
    idleReach + 0.008 * idleWave,
    idlePrism,
    0,
    0.72,
    'none',
    110
  )
}

export function createAuraState(now = 0): AuraState {
  return { phase: 'idle', phaseAt: now - AURA_IDLE_MS, wasRunning: false, runStartedAt: 0 }
}

/**
 * Advances the Pih aura phase from Pi session state (`idle/working/needs-input/error/done`).
 * Pure reducer: returns a new state and whether the phase changed or should sleep at 0fps.
 */
export function advanceAuraState(state: AuraState, input: AuraAdvanceInput): AuraAdvanceResult {
  const now = Number.isFinite(input.now) ? input.now : 0
  const running = input.session === 'working'
  const awaiting = input.session === 'needs-input'
  const failed = input.session === 'error'
  const next: AuraState = { ...state }
  const setPhase = (phase: AuraPhase, at = now): void => {
    next.phase = phase
    next.phaseAt = at
  }

  if (failed) {
    next.wasRunning = false
    if (next.phase !== 'error-halted') {
      setPhase('error-halted')
    }
  } else if (awaiting) {
    next.wasRunning = running
    if (next.phase !== 'awaiting-decision') {
      setPhase('awaiting-decision')
    }
  } else if (next.phase === 'awaiting-decision') {
    if (running) {
      next.wasRunning = true
      next.runStartedAt = now
      setPhase('start')
    } else {
      setPhase('decision-clear')
    }
  } else if (running && !next.wasRunning) {
    next.wasRunning = true
    next.runStartedAt = now
    if (next.phase !== 'start') {
      setPhase('start')
    }
  } else if (!running && next.wasRunning) {
    next.wasRunning = false
    const duration = next.runStartedAt > 0 ? now - next.runStartedAt : 0
    next.runStartedAt = 0
    setPhase(duration >= AURA_LONG_THRESHOLD_MS ? 'long-task-complete' : 'complete')
  }

  const age = now - next.phaseAt
  if (next.phase === 'start' && age >= AURA_START_MS) {
    setPhase(input.session === 'working' || next.wasRunning ? 'running' : 'idle')
  } else if (
    (next.phase === 'complete' && age >= AURA_COMPLETE_MS) ||
    (next.phase === 'decision-clear' && age >= AURA_DECISION_CLEAR_MS)
  ) {
    setPhase('idle', now - AURA_IDLE_MS)
  } else if (next.phase === 'error-halted' && age >= AURA_ERROR_MS) {
    setPhase('idle', now - AURA_IDLE_MS)
  } else if (
    (next.phase === 'focus-fade' && age >= AURA_FOCUS_FADE_MS) ||
    (next.phase === 'long-task-complete' && age >= AURA_LONG_COMPLETE_MS && input.focused !== false)
  ) {
    setPhase('idle', now - AURA_IDLE_MS)
  }
  const changed = next.phase !== state.phase || next.wasRunning !== state.wasRunning
  const sleeping = next.phase === 'idle' && now - next.phaseAt >= AURA_IDLE_MS
  return { state: next, phase: next.phase, changed, sleeping }
}
