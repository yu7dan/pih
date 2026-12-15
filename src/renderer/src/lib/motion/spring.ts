// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: motion-engine.js (SPRING_PRESETS, springLinear)

export type SpringPresetName = 'snappy' | 'bouncy' | 'default' | 'gentle' | 'micro' | 'indicator'

export type SpringConfig = {
  stiffness: number
  damping: number
  mass: number
}

export const SPRING_PRESETS: Readonly<Record<SpringPresetName, Readonly<SpringConfig>>> =
  Object.freeze({
    snappy: Object.freeze({ stiffness: 420, damping: 30, mass: 0.9 }),
    bouncy: Object.freeze({ stiffness: 380, damping: 20, mass: 1 }),
    default: Object.freeze({ stiffness: 380, damping: 26, mass: 1 }),
    gentle: Object.freeze({ stiffness: 260, damping: 26, mass: 1.05 }),
    micro: Object.freeze({ stiffness: 440, damping: 24, mass: 0.85 }),
    indicator: Object.freeze({ stiffness: 430, damping: 32, mass: 0.9 })
  })

export type SpringLinearOptions = Partial<SpringConfig> & {
  preset?: SpringPresetName
  velocity?: number
  restDelta?: number
  restSpeed?: number
  sampleCount?: number
}

export type SpringLinearResult = {
  /** CSS `linear()` easing curve sampled from the analytic spring solution. */
  easing: string
  durationMs: number
  samples: readonly number[]
  /** Analytic position (0 → 1) at time `t` in seconds. */
  solveAt: (t: number) => number
}

const CACHE = new Map<string, SpringLinearResult>()
const CACHE_LIMIT = 64
const DEFAULT_CONFIG: SpringConfig = { stiffness: 380, damping: 26, mass: 1 }

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function finiteOr(value: unknown, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function resolveConfig(opts: SpringLinearOptions | SpringPresetName): SpringConfig {
  const source: SpringLinearOptions = typeof opts === 'string' ? { preset: opts } : opts
  const preset = source.preset ? SPRING_PRESETS[source.preset] : undefined
  return {
    stiffness: clamp(
      finiteOr(source.stiffness ?? preset?.stiffness, DEFAULT_CONFIG.stiffness),
      20,
      3000
    ),
    damping: clamp(finiteOr(source.damping ?? preset?.damping, DEFAULT_CONFIG.damping), 1, 400),
    mass: clamp(finiteOr(source.mass ?? preset?.mass, DEFAULT_CONFIG.mass), 0.05, 20)
  }
}

function createSolver(config: SpringConfig, velocity: number): (t: number) => number {
  const { stiffness, damping, mass } = config
  const w0 = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))

  if (zeta < 1 - 1e-5) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta)
    const coeff = (velocity - zeta * w0) / wd
    return (t) =>
      t <= 0 ? 0 : 1 + Math.exp(-zeta * w0 * t) * (-Math.cos(wd * t) + coeff * Math.sin(wd * t))
  }
  if (zeta > 1 + 1e-5) {
    const gamma = w0 * Math.sqrt(zeta * zeta - 1)
    const r1 = -zeta * w0 + gamma
    const r2 = -zeta * w0 - gamma
    const c1 = (velocity + r2) / (2 * gamma)
    const c2 = -1 - c1
    return (t) => (t <= 0 ? 0 : 1 + c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t))
  }
  const coeff = velocity - w0
  return (t) => (t <= 0 ? 0 : 1 + Math.exp(-w0 * t) * (-1 + coeff * t))
}

function createVelocity(config: SpringConfig, velocity: number): (t: number) => number {
  const { stiffness, damping, mass } = config
  const w0 = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))

  if (zeta < 1 - 1e-5) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta)
    const coeff = (velocity - zeta * w0) / wd
    return (t) => {
      if (t <= 0) {
        return velocity
      }
      const cos = Math.cos(wd * t)
      const sin = Math.sin(wd * t)
      return (
        Math.exp(-zeta * w0 * t) * (-zeta * w0 * (-cos + coeff * sin) + wd * sin + coeff * wd * cos)
      )
    }
  }
  if (zeta > 1 + 1e-5) {
    const gamma = w0 * Math.sqrt(zeta * zeta - 1)
    const r1 = -zeta * w0 + gamma
    const r2 = -zeta * w0 - gamma
    const c1 = (velocity + r2) / (2 * gamma)
    const c2 = -1 - c1
    return (t) => (t <= 0 ? velocity : c1 * r1 * Math.exp(r1 * t) + c2 * r2 * Math.exp(r2 * t))
  }
  const coeff = velocity - w0
  return (t) => {
    if (t <= 0) {
      return velocity
    }
    const decay = Math.exp(-w0 * t)
    return decay * (w0 - w0 * (-1 + coeff * t) + coeff)
  }
}

/**
 * Solves a damped spring and samples it into a CSS `linear()` easing curve.
 * Deterministic for identical options; results are cached (max 64 entries).
 */
export function springLinear(
  opts: SpringLinearOptions | SpringPresetName = {}
): SpringLinearResult {
  const source: SpringLinearOptions = typeof opts === 'string' ? { preset: opts } : opts
  const config = resolveConfig(source)
  const velocity = clamp(finiteOr(source.velocity, 0), -50, 50)
  const restDelta = clamp(finiteOr(source.restDelta, 0.001), 0.0001, 0.05)
  const restSpeed = clamp(finiteOr(source.restSpeed, 0.001), 0.0001, 0.05)
  const sampleCount = Math.round(clamp(finiteOr(source.sampleCount, 40), 12, 96))
  const key = `${config.stiffness}|${config.damping}|${config.mass}|${velocity}|${restDelta}|${restSpeed}|${sampleCount}`
  const cached = CACHE.get(key)
  if (cached) {
    return cached
  }

  const position = createSolver(config, velocity)
  const speed = createVelocity(config, velocity)
  const dt = 1 / 240
  let endT = 0.08
  for (let t = dt; t <= 3.6; t += dt) {
    if (Math.abs(1 - position(t)) > restDelta || Math.abs(speed(t)) > restSpeed) {
      endT = t
    }
  }
  const durationSeconds = clamp(endT + dt, 0.08, 3.6)
  const samples: number[] = Array.from({ length: sampleCount }, () => 0)
  samples[0] = 0
  for (let index = 1; index < sampleCount - 1; index += 1) {
    samples[index] = Number(position((index / (sampleCount - 1)) * durationSeconds).toFixed(4))
  }
  samples[sampleCount - 1] = 1
  const result: SpringLinearResult = Object.freeze({
    easing: `linear(${samples.join(', ')})`,
    durationMs: Math.round(durationSeconds * 1000),
    samples: Object.freeze(samples),
    solveAt: position
  })
  if (CACHE.size >= CACHE_LIMIT) {
    const oldest = CACHE.keys().next().value
    if (oldest !== undefined) {
      CACHE.delete(oldest)
    }
  }
  CACHE.set(key, result)
  return result
}

/** Springs are only used by `standard` and `ultra` tiers. */
export function springPresetConfig(preset: SpringPresetName): Readonly<SpringConfig> {
  return SPRING_PRESETS[preset]
}

export function springDurationMs(opts: SpringLinearOptions | SpringPresetName = {}): number {
  return springLinear(opts).durationMs
}
