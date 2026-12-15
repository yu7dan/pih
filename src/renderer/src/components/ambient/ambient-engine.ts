// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: ripple-core.js (glyph field 2D renderer, palettes, dispose/sleep lifecycle)

import { ambientProfile, type AmbientTier } from '@/lib/motion'
import type { AuraOptics } from './aura'
import {
  paintAuraGlow,
  paintNebula,
  mixRgb,
  rgba,
  type AmbientColors,
  type AmbientPalette,
  type AmbientPaintContext
} from './ambient-paint'
import { cloudClear, glyphCharAt, patchClear, RIPPLE, type Rgb } from './ripple-noise'
import { createWaveField, type WaveField } from './ripple-wave-field'
import type { WaveDisturbOptions } from './ripple-wave-sources'

export type AmbientEngineOptions = {
  canvas: HTMLCanvasElement
  dark?: boolean
  palette?: AmbientPalette
  colors?: Partial<AmbientColors>
  fontFamily?: string
}

export type AmbientDrawState = {
  now: number
  tier: AmbientTier
  still?: boolean
  reduceEffects?: boolean
  aura?: AuraOptics | null
}

export type AmbientEngine = {
  readonly mode: '2d' | 'none'
  resize: (width: number, height: number, dpr: number, maxCells?: number) => void
  draw: (state: AmbientDrawState) => boolean
  disturb: (x: number, y: number, options?: WaveDisturbOptions | null) => void
  skimmer: (x: number, y: number, speedNorm?: number) => void
  reset: () => void
  sleep: () => void
  wake: () => void
  releaseBackingStore: () => void
  dispose: () => void
  isSleeping: () => boolean
  isReleased: () => boolean
  getSize: () => { width: number; height: number; dpr: number; columns: number; rows: number }
}

const MAX_CELLS = 6000
const DARK_COLORS: AmbientColors = { ink: [146, 148, 156], wave: [214, 218, 228] }
const LIGHT_COLORS: AmbientColors = { ink: [104, 114, 134], wave: [37, 99, 235] }

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(Number.isFinite(value) ? value : min)))
}

function gridSize(
  width: number,
  height: number,
  maxCells: number
): { columns: number; rows: number } {
  let columns = clampInt(Math.ceil(width / RIPPLE.cellWidth), 1, 240)
  let rows = clampInt(Math.ceil(height / RIPPLE.cellHeight), 1, 140)
  const cap = Math.max(64, maxCells || MAX_CELLS)
  if (columns * rows > cap) {
    const scale = Math.sqrt(cap / (columns * rows))
    columns = Math.max(1, Math.floor(columns * scale))
    rows = Math.max(1, Math.floor(rows * scale))
  }
  return { columns, rows }
}

function noopEngine(): AmbientEngine {
  return {
    mode: 'none',
    resize: () => {},
    draw: () => false,
    disturb: () => {},
    skimmer: () => {},
    reset: () => {},
    sleep: () => {},
    wake: () => {},
    releaseBackingStore: () => {},
    dispose: () => {},
    isSleeping: () => true,
    isReleased: () => true,
    getSize: () => ({ width: 0, height: 0, dpr: 1, columns: 0, rows: 0 })
  }
}

export function createAmbientEngine(options: AmbientEngineOptions): AmbientEngine {
  const canvas = options.canvas
  const context = canvas.getContext?.('2d') as CanvasRenderingContext2D | null
  if (!context) {
    return noopEngine()
  }
  const palette = options.palette ?? 'mono'
  const fontFamily = options.fontFamily ?? 'ui-monospace, Consolas, monospace'
  const darkness = options.dark === true
  const defaults = darkness ? DARK_COLORS : LIGHT_COLORS
  const colors: AmbientColors = {
    ink: options.colors?.ink ?? defaults.ink,
    wave: options.colors?.wave ?? defaults.wave,
    background: options.colors?.background
  }
  let width = 0
  let height = 0
  let dpr = 1
  let columns = 0
  let rows = 0
  let field: WaveField = createWaveField(0, 0)
  let sleeping = false
  let released = false
  let disposed = false
  let lastTick = -1
  let lastDrawAt = 0
  let frameCount = 0
  const tint: Rgb = [0, 0, 0]

  function restoreBackingStore(): void {
    if (!released) {
      return
    }
    canvas.width = Math.max(0, Math.round(width * dpr))
    canvas.height = Math.max(0, Math.round(height * dpr))
    released = false
  }

  function resize(
    nextWidth: number,
    nextHeight: number,
    nextDpr: number,
    maxCells = MAX_CELLS
  ): void {
    if (disposed) {
      return
    }
    width = Math.max(0, nextWidth)
    height = Math.max(0, nextHeight)
    dpr = Math.max(1, Math.min(4, Number.isFinite(nextDpr) ? nextDpr : 1))
    const grid = gridSize(width, height, maxCells)
    columns = grid.columns
    rows = grid.rows
    const nextField = createWaveField(columns, rows, () => 0.5)
    for (
      let index = 0;
      index < Math.min(field.height.length, nextField.height.length);
      index += 1
    ) {
      nextField.height[index] = field.height[index]
    }
    field = nextField
    released = true
    restoreBackingStore()
    released = false
    lastTick = -1
    lastDrawAt = 0
  }

  function draw(state: AmbientDrawState): boolean {
    if (disposed || sleeping || !context || width <= 0 || height <= 0) {
      return false
    }
    const profile = ambientProfile(state.tier)
    if (profile.intensity <= 0) {
      return false
    }
    restoreBackingStore()
    const maxCells = profile.maxCells || MAX_CELLS
    if (columns * rows > maxCells || columns === 0 || rows === 0) {
      resize(width, height, dpr, maxCells)
    }
    const still = Boolean(state.still)
    const delta =
      lastDrawAt > 0 ? Math.max(0, Math.min(0.05, (state.now - lastDrawAt) / 1000)) : 1 / 30
    if (!still) {
      field.advance(delta)
    }
    lastDrawAt = state.now
    context.setTransform?.(dpr, 0, 0, dpr, 0, 0)
    if (colors.background) {
      context.fillStyle = rgba(colors.background, 1)
      context.fillRect(0, 0, width, height)
    } else {
      context.clearRect(0, 0, width, height)
    }
    const intensity = profile.intensity
    const paint: AmbientPaintContext = {
      context,
      width,
      height,
      dark: darkness,
      palette,
      colors,
      still,
      now: state.now,
      reduceEffects: Boolean(state.reduceEffects),
      intensity,
      aura: state.aura ?? null
    }
    paintAuraGlow(paint, tint)
    paintNebula(paint, tint)
    const tick = Math.floor(state.now / 180)
    const tickChanged = tick !== lastTick
    lastTick = tick
    const idleAlpha = (darkness ? RIPPLE.idleAlphaDark : RIPPLE.idleAlphaLight) * profile.alphaScale
    const prismMix = Math.max(0, Math.min(1, (state.aura?.prism ?? 0) * profile.prismStrength))
    context.font = `${RIPPLE.fontSize}px ${fontFamily}`
    context.textBaseline = 'top'
    let drawn = 0
    for (let row = 0; row < rows; row += 1) {
      const y = row * RIPPLE.cellHeight
      for (let column = 0; column < columns; column += 1) {
        const cell = row * columns + column
        const wave = Math.abs(field.height[cell] ?? 0)
        const x = column * RIPPLE.cellWidth
        const clear =
          cloudClear(x + (still ? 0 : state.now * 0.0001), y) *
          patchClear(x, y - (still ? 0 : state.now * 0.00006))
        const activity = Math.min(1, wave * RIPPLE.waveGain)
        const alpha = Math.min(
          RIPPLE.lightAlphaScale,
          (idleAlpha * clear + activity * RIPPLE.waveAlpha * 0.32) * (0.72 + 0.28 * intensity)
        )
        if (alpha < 0.014) {
          continue
        }
        const character = glyphCharAt(column, row, tickChanged ? tick : Math.floor(state.now / 240))
        const tone = mixRgb(
          colors.ink,
          colors.wave,
          Math.min(1, activity * 0.85 + prismMix * 0.35),
          tint
        )
        context.fillStyle = rgba(tone, alpha)
        context.fillText(character, x, y)
        drawn += 1
      }
    }
    frameCount += 1
    if (still) {
      sleeping = false
    }
    return drawn > 0 || frameCount > 0
  }

  function disturbs(x: number, y: number, disturbance?: WaveDisturbOptions | null): void {
    if (disposed || columns <= 0 || rows <= 0) {
      return
    }
    field.disturb(x / RIPPLE.cellWidth, y / RIPPLE.cellHeight, disturbance)
  }

  function skimmer(x: number, y: number, speedNorm = 0.5): void {
    if (disposed || columns <= 0 || rows <= 0) {
      return
    }
    field.skimmer(x / RIPPLE.cellWidth, y / RIPPLE.cellHeight, speedNorm)
  }

  return {
    mode: '2d',
    resize,
    draw,
    disturb: disturbs,
    skimmer,
    reset(): void {
      field = createWaveField(columns, rows, () => 0.5)
      lastTick = -1
    },
    sleep(): void {
      sleeping = true
    },
    wake(): void {
      sleeping = false
      lastDrawAt = 0
    },
    releaseBackingStore(): void {
      if (released || disposed) {
        return
      }
      released = true
      canvas.width = 0
      canvas.height = 0
    },
    dispose(): void {
      if (disposed) {
        return
      }
      disposed = true
      sleeping = true
      if (!released) {
        released = true
        canvas.width = 0
        canvas.height = 0
      }
    },
    isSleeping: () => sleeping,
    isReleased: () => released,
    getSize: () => ({ width, height, dpr, columns, rows })
  }
}
