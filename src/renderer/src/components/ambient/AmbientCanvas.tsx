// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: home-ripple-host.js (mount/host pattern) — Pih-native React host, no host selectors

import * as React from 'react'

import { DEFAULT_AMBIENT_TIER, type AmbientTier } from '@/lib/motion'
import { cn } from '@/lib/class-names'
import { createAmbientController } from './ambient-controller'
import type { AmbientController } from './ambient-types'
import type { AuraSessionState, AuraStyle } from './aura'
import type { AmbientColors, AmbientPalette } from './ambient-paint'

type AmbientCanvasProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /** Ambient tier; default resolves from `<html data-ambient-tier>` then the full `ultra` tier. */
  tier?: AmbientTier
  enabled?: boolean
  /** Pointer ripple is on by default; pass `false` to keep the layer non-interactive. */
  interactive?: boolean
  sessionState?: AuraSessionState
  auraStyle?: AuraStyle
  reducedMotion?: boolean
  /** Render a single deterministic static frame (fixtures and reduced-effects previews). */
  still?: boolean
  observeIntersection?: boolean
  pauseOnBlur?: boolean
  dark?: boolean
  palette?: AmbientPalette
  colors?: Partial<AmbientColors>
}

/**
 * Pih ambient layer host: mounts a canvas inside the current surface, lazily creates the
 * ambient controller in an effect, and disposes observers/listeners/backing store on unmount.
 */
function AmbientCanvas({
  tier,
  enabled = true,
  interactive = true,
  sessionState = 'idle',
  auraStyle = 'vivid',
  reducedMotion,
  still = false,
  observeIntersection = true,
  pauseOnBlur = true,
  dark = false,
  palette = 'prism',
  colors,
  className,
  ...props
}: AmbientCanvasProps): React.JSX.Element {
  const hostRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const controllerRef = React.useRef<AmbientController | null>(null)
  const resolvedTier = tier ?? DEFAULT_AMBIENT_TIER

  React.useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) {
      return
    }
    const controller = createAmbientController({
      canvas,
      host,
      tier,
      enabled,
      interactive,
      sessionState,
      auraStyle,
      reducedMotion,
      still,
      observeIntersection,
      pauseOnBlur,
      dark,
      palette,
      colors
    })
    controllerRef.current = controller
    const rect = host.getBoundingClientRect()
    controller.resize(
      rect.width || host.clientWidth,
      rect.height || host.clientHeight,
      window.devicePixelRatio || 1
    )
    controller.refresh()
    return () => {
      controller.dispose()
      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
    }
  }, [
    auraStyle,
    colors,
    dark,
    enabled,
    interactive,
    observeIntersection,
    palette,
    pauseOnBlur,
    reducedMotion,
    sessionState,
    still,
    tier
  ])

  return (
    <div
      ref={hostRef}
      data-slot="ambient-canvas"
      data-motion="ambient"
      data-ambient-tier={resolvedTier}
      aria-hidden="true"
      className={cn('pih-ambient-layer', className)}
      {...props}
    >
      <canvas ref={canvasRef} className="pih-ambient-canvas" />
    </div>
  )
}

export { AmbientCanvas }
export type { AmbientCanvasProps }
