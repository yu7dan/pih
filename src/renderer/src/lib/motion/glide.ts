// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: motion-engine.js (glideIndicator)

import {
  animateSpring,
  noopSpringHandle,
  resolveAnimateTier,
  type SpringAnimateOptions,
  type SpringHandle
} from './animate'
import { SPRING_PRESETS } from './spring'

export type RectLike = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
export type RectInput = Element | RectLike | null | undefined

function toRect(input: RectInput): RectLike | null {
  if (!input) {
    return null
  }
  const rect =
    typeof (input as Element).getBoundingClientRect === 'function'
      ? (input as Element).getBoundingClientRect()
      : (input as RectLike)
  if (!Number.isFinite(rect.left) || !Number.isFinite(rect.top)) {
    return null
  }
  return { left: rect.left, top: rect.top, width: rect.width || 0, height: rect.height || 0 }
}

/** Glides a floating indicator from its previous rect to the next active rect. */
export function glideIndicator(
  element: Element | null,
  prevRect: RectInput,
  nextRect: RectInput,
  options: SpringAnimateOptions & { scaleAxis?: boolean } = {}
): SpringHandle {
  if (!element) {
    return noopSpringHandle()
  }
  if (resolveAnimateTier(options) === 'off') {
    return noopSpringHandle(0, 'step-end')
  }
  const from = toRect(prevRect)
  const to = toRect(nextRect) ?? toRect(element)
  if (!to || to.width <= 0 || to.height <= 0) {
    return noopSpringHandle()
  }
  if (!from || from.width <= 0 || from.height <= 0) {
    return animateSpring(
      element,
      [
        { opacity: 0, transform: 'scale(0.94)' },
        { opacity: 1, transform: 'scale(1)' }
      ],
      { ...SPRING_PRESETS.indicator, ...options, slot: 'glide' }
    )
  }
  const dx = from.left - to.left
  const dy = from.top - to.top
  const sx = from.width / to.width
  const sy = from.height / to.height
  const scaleAxis =
    options.scaleAxis !== false && (Math.abs(sx - 1) >= 0.025 || Math.abs(sy - 1) >= 0.025)
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && !scaleAxis) {
    return noopSpringHandle()
  }
  const transform = (x: number, y: number, scaleX: number, scaleY: number): string =>
    scaleAxis
      ? `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`
      : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
  return animateSpring(
    element,
    [{ transform: transform(dx, dy, sx, sy) }, { transform: transform(0, 0, 1, 1) }],
    {
      ...SPRING_PRESETS.indicator,
      ...options,
      transformOrigin: scaleAxis ? '0 0' : '50% 50%',
      slot: 'glide'
    }
  )
}
