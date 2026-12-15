// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: ripple-core.js (createWaveField drive/step/disturb/skimmer/advance)

import {
  clamp01,
  clampNumber,
  fastTanh,
  MAX_WAVE_ADVANCE,
  REST_WAVE_HEIGHT,
  RIPPLE,
  WAVE_STEP
} from './ripple-noise'
import { createWaveGrid } from './ripple-wave-grid'
import {
  buildDisturbSource,
  buildSkimmerSource,
  type WaveDisturbOptions,
  type WaveSource
} from './ripple-wave-sources'

export type WaveField = {
  height: Float32Array
  active: () => boolean
  disturb: (column: number, row: number, options?: WaveDisturbOptions | null) => void
  skimmer: (column: number, row: number, speedNorm?: number) => void
  advance: (seconds: number, maxSteps?: number) => void
}

export function createWaveField(
  columnsInput: number,
  rowsInput: number,
  random: () => number = Math.random
): WaveField {
  const grid = createWaveGrid(columnsInput, rowsInput, random)
  const { columns, rows, height, velocity, speedSquared, damping } = grid
  const sources: WaveSource[] = []
  const invW2 = 1 / (RIPPLE.cellWidth * RIPPLE.cellWidth)
  const invH2 = 1 / (RIPPLE.cellHeight * RIPPLE.cellHeight)
  const loadDecay = Math.exp(-WAVE_STEP / RIPPLE.injectLoadDecay)
  const wakeLoadDecay = Math.exp(-WAVE_STEP / 0.2)
  const knee = RIPPLE.heightKnee
  const span = Math.max(0.01, RIPPLE.heightCap - RIPPLE.heightKnee)
  let moving = false
  let behind = 0
  let load = 0
  let wakeLoad = 0
  let actC0 = columns
  let actC1 = -1
  let actR0 = rows
  let actR1 = -1
  let rExp = new Float64Array(32)
  let cExp = new Float64Array(64)

  const softGain = (k: number, accumulated: number): number => {
    const n = 1 + accumulated
    return Math.tanh(k * n) / (Math.tanh(k) * n)
  }
  const injectGain = (): number => softGain(RIPPLE.injectSoftness, load)
  const skimmerGain = (): number => softGain(0.85, wakeLoad)

  function driveSources(list: WaveSource[]): number {
    let keep = 0
    for (const source of list) {
      if (source.delay > 0) {
        source.delay -= WAVE_STEP
        list[keep] = source
        keep += 1
        continue
      }
      const freq = source.frequency || RIPPLE.sourceFrequency
      const envelope = Math.sin((Math.PI * source.time) / source.duration)
      const rate = Math.cos(2 * Math.PI * freq * source.time) * 2 * Math.PI * RIPPLE.sourceFrequency
      const radius = RIPPLE.sourceRadius * source.radiusScale
      const inv2r2 = 1 / (2 * radius * radius)
      const gain = RIPPLE.sourceAmplitude * source.amplitudeScale * envelope * rate * WAVE_STEP
      const reachColumns = Math.ceil((radius * 3) / RIPPLE.cellWidth)
      const reachRows = Math.ceil((radius * 3) / RIPPLE.cellHeight)
      const r0 = Math.max(0, source.row - reachRows)
      const r1 = Math.min(rows - 1, source.row + reachRows)
      const c0 = Math.max(0, source.column - reachColumns)
      const c1 = Math.min(columns - 1, source.column + reachColumns)
      actR0 = Math.min(actR0, r0)
      actR1 = Math.max(actR1, r1)
      actC0 = Math.min(actC0, c0)
      actC1 = Math.max(actC1, c1)
      if (r1 - r0 + 1 > rExp.length) {
        rExp = new Float64Array(r1 - r0 + 1)
      }
      if (c1 - c0 + 1 > cExp.length) {
        cExp = new Float64Array(c1 - c0 + 1)
      }
      for (let r = r0; r <= r1; r += 1) {
        const dy = (r - source.row) * RIPPLE.cellHeight
        rExp[r - r0] = Math.exp(-(dy * dy) * inv2r2)
      }
      for (let c = c0; c <= c1; c += 1) {
        const dx = (c - source.column) * RIPPLE.cellWidth
        cExp[c - c0] = Math.exp(-(dx * dx) * inv2r2)
      }
      for (let r = r0; r <= r1; r += 1) {
        const rGain = gain * rExp[r - r0]
        const rowBase = r * columns
        for (let c = c0; c <= c1; c += 1) {
          const index = rowBase + c
          let value = height[index] + rGain * cExp[c - c0]
          const abs = Math.abs(value)
          if (abs > knee) {
            value = (value < 0 ? -1 : 1) * (knee + span * fastTanh((abs - knee) / span))
          }
          height[index] = value
        }
      }
      source.time += WAVE_STEP
      if (source.time < source.duration) {
        list[keep] = source
        keep += 1
      }
    }
    list.length = keep
    return keep
  }

  function step(): void {
    let peak = 0
    if (actC0 <= actC1 && actR0 <= actR1) {
      const rStart = Math.max(0, actR0 - 1)
      const rEnd = Math.min(rows - 1, actR1 + 1)
      const cStart = Math.max(0, actC0 - 1)
      const cEnd = Math.min(columns - 1, actC1 + 1)
      const decayMul = 1 - 0.35 * WAVE_STEP
      for (let r = rStart; r <= rEnd; r += 1) {
        const rowBase = r * columns
        for (let c = cStart; c <= cEnd; c += 1) {
          const cell = rowBase + c
          const here = height[cell]
          const left = c > 0 ? height[cell - 1] : here
          const right = c < columns - 1 ? height[cell + 1] : here
          const above = r > 0 ? height[cell - columns] : here
          const below = r < rows - 1 ? height[cell + columns] : here
          const laplacian = (left + right - 2 * here) * invW2 + (above + below - 2 * here) * invH2
          velocity[cell] +=
            (speedSquared[cell] * laplacian - damping[cell] * velocity[cell]) * WAVE_STEP
        }
      }
      let nC0 = columns
      let nC1 = -1
      let nR0 = rows
      let nR1 = -1
      for (let r = rStart; r <= rEnd; r += 1) {
        const rowBase = r * columns
        for (let c = cStart; c <= cEnd; c += 1) {
          const cell = rowBase + c
          const vel = velocity[cell]
          const nextHeight = (height[cell] + vel * WAVE_STEP) * decayMul
          const absHeight = Math.abs(nextHeight)
          const absVel = Math.abs(vel)
          peak = Math.max(peak, absHeight)
          if (absHeight > 1e-5 || absVel > 5e-5) {
            height[cell] = nextHeight
            nC0 = Math.min(nC0, c)
            nC1 = Math.max(nC1, c)
            nR0 = Math.min(nR0, r)
            nR1 = Math.max(nR1, r)
          } else if (nextHeight !== 0 || vel !== 0) {
            height[cell] = 0
            velocity[cell] = 0
          }
        }
      }
      actC0 = nC0
      actC1 = nC1
      actR0 = nR0
      actR1 = nR1
    }
    driveSources(sources)
    if (peak === 0 && actC0 <= actC1) {
      for (let r = actR0; r <= actR1; r += 1) {
        const rowBase = r * columns
        for (let c = actC0; c <= actC1; c += 1) {
          peak = Math.max(peak, Math.abs(height[rowBase + c]))
        }
      }
    }
    load *= loadDecay
    wakeLoad *= wakeLoadDecay
    moving = sources.length > 0 || peak > REST_WAVE_HEIGHT
    if (moving) {
      return
    }
    if (actC0 <= actC1 && actR0 <= actR1) {
      for (let r = actR0; r <= actR1; r += 1) {
        const start = r * columns + actC0
        const end = r * columns + actC1 + 1
        height.fill(0, start, end)
        velocity.fill(0, start, end)
      }
    } else {
      height.fill(0)
      velocity.fill(0)
    }
    speedSquared.fill(0)
    load = 0
    wakeLoad = 0
    actC0 = columns
    actC1 = -1
    actR0 = rows
    actR1 = -1
  }

  const clampCoord = (column: number, row: number): { c: number; r: number } | null => {
    if (columns <= 0 || rows <= 0 || !Number.isFinite(column) || !Number.isFinite(row)) {
      return null
    }
    return {
      c: clampNumber(Math.floor(column), 0, columns - 1),
      r: clampNumber(Math.floor(row), 0, rows - 1)
    }
  }

  return {
    height,
    active: () => moving,
    disturb(column, row, options) {
      const point = clampCoord(column, row)
      if (!point) {
        return
      }
      const opts = options && typeof options === 'object' ? options : null
      if (opts?.wake) {
        grid.raiseWakeSpeeds(
          point.c,
          point.r,
          Number.isFinite(opts.speedNorm) ? clamp01(Number(opts.speedNorm)) : 0.5
        )
      } else {
        grid.raiseSpeeds(point.c, point.r)
      }
      sources.push(buildDisturbSource(point.c, point.r, opts, random, injectGain()))
      load += Number.isFinite(Number(opts?.loadWeight)) ? Math.max(0, Number(opts?.loadWeight)) : 1
      moving = true
    },
    skimmer(column, row, speedNorm = 0.5) {
      const point = clampCoord(column, row)
      if (!point) {
        return
      }
      const speed = Number.isFinite(Number(speedNorm)) ? clamp01(Number(speedNorm)) : 0.5
      grid.raiseWakeSpeeds(point.c, point.r, speed)
      const amplitude = (0.048 + 0.088 * speed) * skimmerGain()
      const last = sources.at(-1)
      if (
        last?.skimmer &&
        Math.abs(last.column - point.c) <= 2 &&
        Math.abs(last.row - point.r) <= 2 &&
        last.time < 0.036
      ) {
        last.column = point.c
        last.row = point.r
        last.amplitudeScale = Math.min(0.145, Math.max(last.amplitudeScale, amplitude))
        moving = true
        return
      }
      if (sources.length >= 24) {
        const dropIndex = sources.findIndex((source) => source.skimmer)
        if (dropIndex !== -1) {
          sources.splice(dropIndex, 1)
        }
      }
      sources.push(buildSkimmerSource(point.c, point.r, amplitude))
      wakeLoad = Math.min(2.4, wakeLoad + 0.28)
      moving = true
    },
    advance(seconds, maxSteps = 0) {
      const delta = Math.min(seconds, MAX_WAVE_ADVANCE)
      behind = maxSteps > 0 ? Math.min(behind + delta, MAX_WAVE_ADVANCE * 2) : behind + delta
      let count = 0
      while (behind >= WAVE_STEP && (!(maxSteps > 0) || count < maxSteps)) {
        step()
        behind -= WAVE_STEP
        count += 1
      }
    }
  }
}
