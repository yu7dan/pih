// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: ripple-core.js (aura/nebula field optics, palette blending)

import type { AuraOptics } from './aura'
import { computeNebulaLobes, RIPPLE, spectrumRgb, type NebulaLobe, type Rgb } from './ripple-noise'

export type AmbientPalette = 'mono' | 'aura' | 'prism' | 'nebula' | 'spectrum'

export type AmbientColors = {
  ink: Rgb
  wave: Rgb
  background?: Rgb
}

export type AmbientPaintContext = {
  context: CanvasRenderingContext2D
  width: number
  height: number
  dark: boolean
  palette: AmbientPalette
  colors: AmbientColors
  still: boolean
  now: number
  reduceEffects: boolean
  intensity: number
  aura: AuraOptics | null
}

const LOBES: NebulaLobe[] = [
  { x: 0, y: 0, radius: 0, strength: 0, hue: 0 },
  { x: 0, y: 0, radius: 0, strength: 0, hue: 0 },
  { x: 0, y: 0, radius: 0, strength: 0, hue: 0 }
]

export function rgba(rgb: Rgb, alpha: number): string {
  return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha.toFixed(4)})`
}

export function mixRgb(a: Rgb, b: Rgb, t: number, out: Rgb = [0, 0, 0]): Rgb {
  out[0] = a[0] + (b[0] - a[0]) * t
  out[1] = a[1] + (b[1] - a[1]) * t
  out[2] = a[2] + (b[2] - a[2]) * t
  return out
}

export function paintAuraGlow(paint: AmbientPaintContext, tint: Rgb): void {
  const { context, width, height, dark, palette, colors, reduceEffects, intensity, aura } = paint
  if (reduceEffects || !aura || aura.strength <= 0.004) {
    return
  }
  const radius = Math.max(24, aura.reach * width * 0.5)
  const cx = width * 0.5
  const cy = height * (0.86 + 0.24 * aura.prism)
  const tone =
    palette === 'mono' ? colors.ink : spectrumRgb(0.58, tint, dark, palette === 'prism' ? 0 : 5)
  const gradient = context.createRadialGradient?.(cx, cy, 0, cx, cy, radius)
  if (!gradient) {
    return
  }
  const alpha = Math.min(0.42, aura.strength * RIPPLE.auraLift * intensity)
  gradient.addColorStop(0, rgba(tone, alpha))
  gradient.addColorStop(0.55, rgba(tone, alpha * 0.35))
  gradient.addColorStop(1, rgba(tone, 0))
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

export function paintNebula(paint: AmbientPaintContext, tint: Rgb): void {
  const { context, width, height, dark, palette, reduceEffects, intensity, still, now } = paint
  if (reduceEffects || palette === 'mono' || palette === 'aura') {
    return
  }
  computeNebulaLobes(now / 1000, width, height, still, LOBES)
  for (const lobe of LOBES) {
    const gradient = context.createRadialGradient?.(
      lobe.x,
      lobe.y,
      0,
      lobe.x,
      lobe.y,
      Math.max(1, lobe.radius)
    )
    if (!gradient) {
      continue
    }
    const rgb = spectrumRgb(lobe.hue, tint, dark, palette === 'prism' ? 0 : 5)
    const alpha = Math.min(0.18, lobe.strength * RIPPLE.nebulaTint * intensity)
    gradient.addColorStop(0, rgba(rgb, alpha))
    gradient.addColorStop(1, rgba(rgb, 0))
    context.fillStyle = gradient
    context.beginPath()
    context.arc(lobe.x, lobe.y, lobe.radius, 0, Math.PI * 2)
    context.fill()
  }
}
