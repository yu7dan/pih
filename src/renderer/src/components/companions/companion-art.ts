// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: adapted the pixel companion layer compositor and canvas frame sizing for Pih; dropped poses, props, seasonal decor and host bindings.

import {
  PALETTES,
  SYMBOLS,
  companionPartsFor,
  type CompanionSpecies,
  type Frame,
  type FrameMap
} from './companion-atlas'

export { COMPANION_SPECIES, type CompanionSpecies } from './companion-atlas'

export const COMPANION_FRAME = {
  cols: 24,
  rows: 18,
  ox: 4,
  oy: 5,
  px: 3,
  width: 72,
  height: 54
} as const

type CompanionMood = 'idle' | 'blink' | 'happy' | 'hop'

const CYCLE_TICKS = 80

function moodForTick(tick: number, reducedMotion: boolean): CompanionMood {
  if (reducedMotion) {
    return 'idle'
  }
  const phase = ((tick % CYCLE_TICKS) + CYCLE_TICKS) % CYCLE_TICKS
  if (phase === 60 || phase === 61 || phase === 62) {
    return 'blink'
  }
  if (phase >= 10 && phase <= 13) {
    return 'happy'
  }
  if (phase === 30 || phase === 31) {
    return 'hop'
  }
  return 'idle'
}

function shiftFrame(frame: Frame | undefined, dx: number, dy: number): Frame | undefined {
  if (!frame || (!dx && !dy)) {
    return frame
  }
  return { ...frame, ox: frame.ox + dx, oy: frame.oy + dy }
}

function resolveFrame(dict: FrameMap | undefined, key: string | undefined): Frame | undefined {
  return key && dict ? dict[key] : undefined
}

function buildCompanionLayers(
  species: CompanionSpecies,
  tick: number,
  reducedMotion: boolean
): Frame[] {
  const parts = companionPartsFor(species)
  const isFelineRig = species === 'cat' || species === 'dragon' || species === 'whale'
  const mood = moodForTick(tick, reducedMotion)
  const phase4 = reducedMotion ? 0 : tick % 4

  let bodyKey = 'stand'
  const legsKey = species === 'whale' ? undefined : mood === 'hop' ? 'crouch' : 'stand'
  const shadowKey = mood === 'hop' ? 'w14' : 'w12'
  let eyesKey: string | undefined = 'open'
  let clawLKey: string | undefined = isFelineRig ? undefined : 'stub'
  let clawRKey: string | undefined = isFelineRig ? undefined : 'stub'
  let earsKey: string | undefined = isFelineRig ? 'stand' : undefined
  let pawsKey: string | undefined = isFelineRig ? 'none' : undefined
  let tailKey: string | undefined = isFelineRig ? ['up', 'sway', 'curl', 'up'][phase4] : undefined
  let extraSymbolKey: string | undefined

  if (mood === 'hop') {
    bodyKey = 'squash'
    if (isFelineRig) {
      earsKey = 'nod'
    }
  } else if (mood === 'happy') {
    eyesKey = 'happy'
    extraSymbolKey = 'heart'
    if (species === 'dragon') {
      pawsKey = tick % 2 === 0 ? 'cheer' : 'up'
    } else if (species === 'whale') {
      tailKey = 'puff'
    } else if (species === 'cat') {
      tailKey = 'up'
    } else {
      clawLKey = 'up'
      clawRKey = 'up'
    }
  }

  if (mood === 'blink') {
    eyesKey = tick % 2 === 0 ? 'half' : 'blink'
  }

  const layers: (Frame | undefined)[] = isFelineRig
    ? [
        resolveFrame(parts.shadow, shadowKey),
        resolveFrame(parts.tail, tailKey),
        resolveFrame(parts.legs, legsKey),
        resolveFrame(parts.body, bodyKey),
        resolveFrame(parts.mouth, undefined),
        resolveFrame(parts.ears, earsKey),
        resolveFrame(parts.eyes, eyesKey),
        resolveFrame(parts.paws, pawsKey),
        resolveFrame(SYMBOLS, extraSymbolKey)
      ]
    : [
        resolveFrame(parts.shadow, shadowKey),
        resolveFrame(parts.legs, legsKey),
        resolveFrame(parts.body, bodyKey),
        resolveFrame(parts.eyes, eyesKey),
        resolveFrame(parts.clawL, clawLKey),
        resolveFrame(parts.clawR, clawRKey),
        resolveFrame(SYMBOLS, extraSymbolKey)
      ]

  const present = layers.filter((layer): layer is Frame => Boolean(layer))
  if (mood === 'hop') {
    return present.flatMap((layer) => shiftFrame(layer, 0, 1) ?? [])
  }
  return present
}

function drawLeafLayers(
  ctx: CanvasRenderingContext2D,
  oxGrid: number,
  oyGrid: number,
  pxSize: number,
  palette: Record<string, string>,
  layers: readonly Frame[]
): void {
  let lastColor = ''
  for (const part of layers) {
    for (let ry = 0; ry < part.rows.length; ry += 1) {
      const row = part.rows[ry]
      const y = (oyGrid + part.oy + ry) * pxSize
      for (let rx = 0; rx < row.length; rx += 1) {
        const ch = row[rx]
        if (ch === '.' || ch === ' ') {
          continue
        }
        const color = palette[ch]
        if (!color) {
          continue
        }
        let run = 1
        while (rx + run < row.length) {
          const nextCh = row[rx + run]
          if (nextCh === '.' || nextCh === ' ' || palette[nextCh] !== color) {
            break
          }
          run += 1
        }
        if (color !== lastColor) {
          ctx.fillStyle = color
          lastColor = color
        }
        ctx.fillRect((oxGrid + part.ox + rx) * pxSize, y, pxSize * run, pxSize)
        rx += run - 1
      }
    }
  }
}

/** Draws one deterministic companion frame into a canvas sized to COMPANION_FRAME. */
export function companionFrameSize(pixelSize: number = COMPANION_FRAME.px): {
  width: number
  height: number
} {
  return { width: COMPANION_FRAME.cols * pixelSize, height: COMPANION_FRAME.rows * pixelSize }
}

export function drawCompanionFrame(
  canvas: HTMLCanvasElement,
  species: CompanionSpecies,
  tick: number,
  reducedMotion: boolean,
  pixelSize: number = COMPANION_FRAME.px
): boolean {
  const context = canvas.getContext('2d')
  if (!context) {
    return false
  }
  const dpr =
    typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1
  const frame = companionFrameSize(pixelSize)
  const width = Math.round(frame.width * dpr)
  const height = Math.round(frame.height * dpr)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0)
  context.clearRect(0, 0, frame.width, frame.height)
  context.imageSmoothingEnabled = false
  const layers = buildCompanionLayers(species, tick, reducedMotion)
  drawLeafLayers(
    context,
    COMPANION_FRAME.ox,
    COMPANION_FRAME.oy,
    pixelSize,
    PALETTES[species],
    layers
  )
  return true
}

export function resetCompanionCanvas(canvas: HTMLCanvasElement | null): void {
  if (!canvas) {
    return
  }
  canvas.width = 0
  canvas.height = 0
}
