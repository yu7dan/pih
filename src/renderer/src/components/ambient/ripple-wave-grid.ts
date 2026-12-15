// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: ripple-core.js (createWaveField initialization, speed boost helpers)

import { fractalNoise, RIPPLE } from './ripple-noise'

export type WaveGrid = {
  columns: number
  rows: number
  cells: number
  height: Float32Array
  velocity: Float32Array
  speedSquared: Float32Array
  speedFactor: Float32Array
  damping: Float32Array
  primeFarBaseline: () => void
  boostSpeeds: (
    column: number,
    row: number,
    reachPx: number,
    boost: number,
    falloff: number
  ) => void
  raiseSpeeds: (column: number, row: number) => void
  raiseWakeSpeeds: (column: number, row: number, speedNorm: number) => void
}

function clampDim(value: number): number {
  return value > 0 && Number.isFinite(value) ? Math.floor(value) : 0
}

export function createWaveGrid(
  columnsInput: number,
  rowsInput: number,
  random: () => number = Math.random
): WaveGrid {
  const columns = clampDim(columnsInput)
  const rows = clampDim(rowsInput)
  const cells = columns * rows
  const height = new Float32Array(cells)
  const velocity = new Float32Array(cells)
  const speedSquared = new Float32Array(cells)
  const speedFactor = new Float32Array(cells)
  const damping = new Float32Array(cells)
  const seed = random() * 1000
  const { cellWidth, cellHeight } = RIPPLE
  let baseSpeedPrimed = false

  const setCell = (cell: number, col: number, row: number, noise: number): void => {
    speedFactor[cell] = Math.min(1.4, Math.max(0.3, 1 + RIPPLE.turbulence * (noise - 0.5) * 3.2))
    const edge = Math.min(col, row, columns - 1 - col, rows - 1 - row)
    const border = Math.max(0, 1 - edge / RIPPLE.borderCells)
    damping[cell] = RIPPLE.damping + border * border * 12
  }
  if (columns >= 32 && rows >= 16) {
    const gCols = Math.ceil(columns / 2) + 1
    const gRows = Math.ceil(rows / 2) + 1
    const coarse = new Float32Array(gCols * gRows)
    for (let gr = 0; gr < gRows; gr += 1) {
      const row = Math.min(rows - 1, gr * 2)
      const ny = (row * cellHeight) / RIPPLE.turbulenceScale + seed
      for (let gc = 0; gc < gCols; gc += 1) {
        const col = Math.min(columns - 1, gc * 2)
        coarse[gr * gCols + gc] = fractalNoise(
          (col * cellWidth) / RIPPLE.turbulenceScale + seed,
          ny
        )
      }
    }
    for (let row = 0; row < rows; row += 1) {
      const gr = row >> 1
      const ty = (row & 1) * 0.5
      const rowOff0 = gr * gCols
      const rowOff1 = Math.min(gRows - 1, gr + 1) * gCols
      for (let col = 0; col < columns; col += 1) {
        const gc = col >> 1
        const gc1 = Math.min(gCols - 1, gc + 1)
        const tx = (col & 1) * 0.5
        const n0 = coarse[rowOff0 + gc] + (coarse[rowOff0 + gc1] - coarse[rowOff0 + gc]) * tx
        const n1 = coarse[rowOff1 + gc] + (coarse[rowOff1 + gc1] - coarse[rowOff1 + gc]) * tx
        setCell(row * columns + col, col, row, n0 + (n1 - n0) * ty)
      }
    }
  } else {
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        setCell(
          row * columns + col,
          col,
          row,
          fractalNoise(
            (col * cellWidth) / RIPPLE.turbulenceScale + seed,
            (row * cellHeight) / RIPPLE.turbulenceScale + seed
          )
        )
      }
    }
  }

  function primeFarBaseline(): void {
    if (baseSpeedPrimed) {
      return
    }
    const far = RIPPLE.speedFar
    for (let index = 0; index < cells; index += 1) {
      const speed = far * speedFactor[index]
      const squared = speed * speed
      if (squared > speedSquared[index]) {
        speedSquared[index] = squared
      }
    }
    baseSpeedPrimed = true
  }

  function boostSpeeds(
    column: number,
    row: number,
    reachPx: number,
    boost: number,
    falloff: number
  ): void {
    primeFarBaseline()
    const maxSq = reachPx * reachPx
    const rC = Math.ceil(reachPx / cellWidth)
    const rR = Math.ceil(reachPx / cellHeight)
    const r0 = Math.max(0, row - rR)
    const r1 = Math.min(rows - 1, row + rR)
    const c0 = Math.max(0, column - rC)
    const c1 = Math.min(columns - 1, column + rC)
    for (let r = r0; r <= r1; r += 1) {
      const dy = (r - row) * cellHeight
      const dy2 = dy * dy
      const rowBase = r * columns
      for (let c = c0; c <= c1; c += 1) {
        const dx = (c - column) * cellWidth
        const d2 = dx * dx + dy2
        if (d2 > maxSq) {
          continue
        }
        const cell = rowBase + c
        const speed =
          (RIPPLE.speedFar + boost * Math.exp(-Math.sqrt(d2) / falloff)) * speedFactor[cell]
        const squared = speed * speed
        if (squared > speedSquared[cell]) {
          speedSquared[cell] = squared
        }
      }
    }
  }

  return {
    columns,
    rows,
    cells,
    height,
    velocity,
    speedSquared,
    speedFactor,
    damping,
    primeFarBaseline,
    boostSpeeds,
    raiseSpeeds: (column, row) =>
      boostSpeeds(
        column,
        row,
        RIPPLE.speedFalloff * 4.6,
        RIPPLE.speedNear - RIPPLE.speedFar,
        RIPPLE.speedFalloff
      ),
    raiseWakeSpeeds: (column, row, speedNorm) =>
      boostSpeeds(
        column,
        row,
        RIPPLE.speedFalloff * 0.65,
        (RIPPLE.speedNear - RIPPLE.speedFar) * (0.14 + 0.14 * speedNorm),
        RIPPLE.speedFalloff * 0.55
      )
  }
}
