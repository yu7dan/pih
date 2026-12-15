// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: ripple-core.js (RIPPLE config, noise/cloud/patch fields, spectrum, nebula lobes, color parsing)

export const RIPPLE = Object.freeze({
  fontSize: 10,
  cellWidth: 7,
  cellHeight: 15,
  digitRatio: 0.3,
  cloudScale: 100,
  cloudCoverage: 1,
  cloudSoftness: 0.1,
  cloudDrift: 8,
  idleAlphaLight: 0.172,
  idleAlphaDark: 0.13,
  speedNear: 1100,
  speedFar: 80,
  speedFalloff: 240,
  damping: 1,
  borderCells: 6,
  turbulence: 0.45,
  turbulenceScale: 180,
  sourceFrequency: 6,
  sourceRadius: 36,
  sourceAmplitude: 1.4,
  waveGain: 3.5,
  glowDecay: 1.2,
  glowAlpha: 0.3,
  waveAlpha: 0.85,
  patchScale: 60,
  patchFloor: 0.3,
  edgeFeather: 0.05,
  breathPeriod: 10.5,
  breathDepth: 0.24,
  breathScale: 280,
  calmAlpha: 0.45,
  calmFeather: 36,
  lightAlphaScale: 0.72,
  lightCoolMix: 0.68,
  waveAlphaCap: 0.7,
  injectSoftness: 0.8,
  injectLoadDecay: 0.9,
  heightKnee: 0.9,
  heightCap: 1.6,
  auraTint: 0.48,
  auraLift: 0.78,
  prismTint: 0.68,
  prismCap: 0.74,
  prismBands: 3,
  prismThreshold: 0.2,
  nebulaTint: 0.58,
  nebulaLift: 1.08,
  nebulaFrameMs: 28,
  nebulaPeriods: [8.4, 10.8, 12.8] as const,
  lightInkCool: [74, 90, 118] as const,
  lightWaveCool: [37, 99, 235] as const
})

export const WAVE_STEP = 1 / 600
export const MAX_WAVE_ADVANCE = 0.05
export const REST_WAVE_HEIGHT = 0.003

const DIGITS = '0123456789'
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
const GLYPHS = DIGITS + LETTERS
const COVERAGE_TO_THRESHOLD = 0.39
const TAU = Math.PI * 2
const SPECTRUM = [
  [66, 133, 244],
  [155, 114, 203],
  [234, 67, 53],
  [251, 188, 4]
] as const
const SPECTRUM_LIGHT = [
  [37, 99, 235],
  [124, 58, 237],
  [234, 67, 53],
  [217, 119, 6]
] as const
const NEBULA_PHASES = [0.35, 2.45, 4.55] as const
const NEBULA_ANGLES = [2.85, 0.52, 4.62] as const
const NEBULA_HUES = [0.04, 0.54, 0.8] as const

export type Rgb = [number, number, number]

export type NebulaLobe = {
  x: number
  y: number
  radius: number
  strength: number
  hue: number
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function clamp01(value: number): number {
  return clampNumber(value, 0, 1)
}

const TANH_LUT = new Float32Array(513)
for (let index = 0; index < 513; index += 1) {
  TANH_LUT[index] = Math.tanh(index * 0.01)
}

export function fastTanh(value: number): number {
  const abs = value < 0 ? -value : value
  const result = abs >= 5.12 ? 1 : TANH_LUT[Math.floor(abs * 100 + 0.5)]
  return value < 0 ? -result : result
}

export function hash2d(a: number, b: number): number {
  let hash = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177) | 0
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

export function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const top = hash2d(x0, y0) + (hash2d(x0 + 1, y0) - hash2d(x0, y0)) * sx
  const bottom = hash2d(x0, y0 + 1) + (hash2d(x0 + 1, y0 + 1) - hash2d(x0, y0 + 1)) * sx
  return top + (bottom - top) * sy
}

export function fractalNoise(x: number, y: number): number {
  return (
    (valueNoise(x, y) * 4 +
      valueNoise(x * 2.1 + 7, y * 2.1 + 3) * 2 +
      valueNoise(x * 4.3 + 13, y * 4.3 + 11)) /
    7
  )
}

export function glyphIndex(column: number, row: number, tick: number): number {
  const digit = hash2d(column * 7 + tick * 13, row * 11 + tick * 3) < RIPPLE.digitRatio
  const pick = hash2d(column * 131 + tick, row * 197 + tick * 7)
  return digit
    ? Math.floor(pick * DIGITS.length)
    : DIGITS.length + Math.floor(pick * LETTERS.length)
}

export function smooth01(value: number): number {
  const clamped = clamp01(value)
  return clamped * clamped * (3 - 2 * clamped)
}

export function cloudClear(x: number, y: number): number {
  const noise = fractalNoise(x / RIPPLE.cloudScale, y / RIPPLE.cloudScale)
  const threshold = 0.5 + (RIPPLE.cloudCoverage - 0.5) * COVERAGE_TO_THRESHOLD
  const cloud = smooth01((noise - threshold + RIPPLE.cloudSoftness) / (2 * RIPPLE.cloudSoftness))
  return 0.22 + 0.78 * cloud
}

export function patchClear(x: number, y: number): number {
  const noise = fractalNoise(x / RIPPLE.patchScale + 31, y / RIPPLE.patchScale + 17)
  return RIPPLE.patchFloor + (1 - RIPPLE.patchFloor) * smooth01((noise - 0.35) / 0.3)
}

export function glyphCharAt(column: number, row: number, tick: number): string {
  return GLYPHS[glyphIndex(column, row, tick)] ?? '0'
}

export function spectrumRgb(t: number, out: Rgb = [0, 0, 0], dark = true, spectrumCode = 0): Rgb {
  const bank = dark === false ? GLYPH_SPECTRA_LIGHT : GLYPH_SPECTRA_DARK
  const stops = bank[spectrumCode] ?? (dark === false ? SPECTRUM_LIGHT : SPECTRUM)
  let fraction = (t - Math.floor(t)) * 4
  const index = Math.min(3, Math.floor(fraction))
  fraction -= index
  const a = stops[index]
  const b = stops[(index + 1) & 3]
  out[0] = a[0] + (b[0] - a[0]) * fraction
  out[1] = a[1] + (b[1] - a[1]) * fraction
  out[2] = a[2] + (b[2] - a[2]) * fraction
  return out
}

const GLYPH_SPECTRA_DARK: Record<number, readonly (readonly number[])[]> = {
  0: SPECTRUM,
  1: [
    [148, 74, 52],
    [217, 119, 87],
    [238, 155, 122],
    [246, 189, 96]
  ],
  2: [
    [27, 73, 178],
    [49, 134, 255],
    [92, 198, 252],
    [140, 224, 255]
  ],
  3: [
    [91, 33, 182],
    [139, 92, 246],
    [165, 138, 248],
    [221, 214, 254]
  ],
  4: [
    [146, 64, 14],
    [217, 119, 6],
    [242, 184, 75],
    [253, 230, 138]
  ],
  5: [
    [100, 116, 139],
    [148, 163, 184],
    [203, 213, 225],
    [241, 245, 249]
  ]
}

const GLYPH_SPECTRA_LIGHT: Record<number, readonly (readonly number[])[]> = {
  0: SPECTRUM_LIGHT,
  1: [
    [154, 52, 18],
    [194, 89, 52],
    [217, 119, 87],
    [217, 119, 6]
  ],
  2: [
    [29, 78, 216],
    [37, 99, 235],
    [2, 132, 199],
    [56, 189, 248]
  ],
  3: [
    [76, 29, 149],
    [109, 40, 217],
    [124, 58, 237],
    [147, 51, 234]
  ],
  4: [
    [120, 53, 15],
    [180, 83, 9],
    [217, 119, 6],
    [234, 88, 12]
  ],
  5: [
    [30, 41, 59],
    [51, 65, 85],
    [71, 85, 105],
    [100, 116, 139]
  ]
}

export function computeNebulaLobes(
  seconds: number,
  width: number,
  height: number,
  still: boolean,
  out: NebulaLobe[] = [
    { x: 0, y: 0, radius: 0, strength: 0, hue: 0 },
    { x: 0, y: 0, radius: 0, strength: 0, hue: 0 },
    { x: 0, y: 0, radius: 0, strength: 0, hue: 0 }
  ]
): NebulaLobe[] {
  const time = still ? 2.4 : seconds
  const w = Math.max(1, width)
  const h = Math.max(1, height)
  const diag = Math.sqrt(w * w + h * h)
  for (let index = 0; index < 3; index += 1) {
    const period = Math.max(1, Number(RIPPLE.nebulaPeriods[index]) || 10)
    const rawSin = 0.5 + 0.5 * Math.sin((TAU * time) / period + NEBULA_PHASES[index])
    const envelope = rawSin * rawSin * (3 - 2 * rawSin)
    const strength = still ? 0.28 : 0.04 + 0.96 * envelope ** 1.3
    const direction = index === 1 ? -1 : 1
    const angle =
      NEBULA_ANGLES[index] +
      0.52 * Math.sin(time * (0.13 + index * 0.023) + index * 1.7) +
      direction * time * (0.045 + index * 0.006)
    const ringRadius = 0.34 + 0.045 * Math.cos(time * (0.11 + index * 0.019) + index * 1.1)
    const lobe = out[index]
    lobe.x = (0.5 + ringRadius * 1.06 * Math.cos(angle)) * w
    lobe.y = (0.5 + ringRadius * 0.92 * Math.sin(angle)) * h
    lobe.radius = diag * (0.29 + 0.06 * strength)
    lobe.strength = strength
    const hue = NEBULA_HUES[index] + 0.14 * Math.sin(time * 0.09 + index * 2.1)
    lobe.hue = hue - Math.floor(hue)
  }
  return out
}

export function parseCssColorToRgb(cssColor: string): Rgb | null {
  const value = String(cssColor || '').trim()
  if (!value) {
    return null
  }
  if (value[0] === '#') {
    const hex = value.slice(1)
    if (hex.length === 3) {
      return [
        Number.parseInt(hex[0] + hex[0], 16),
        Number.parseInt(hex[1] + hex[1], 16),
        Number.parseInt(hex[2] + hex[2], 16)
      ]
    }
    if (hex.length >= 6) {
      return [
        Number.parseInt(hex.slice(0, 2), 16),
        Number.parseInt(hex.slice(2, 4), 16),
        Number.parseInt(hex.slice(4, 6), 16)
      ]
    }
  }
  const match = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(value)
  if (match) {
    return [
      Math.round(Number(match[1])),
      Math.round(Number(match[2])),
      Math.round(Number(match[3]))
    ]
  }
  return null
}
