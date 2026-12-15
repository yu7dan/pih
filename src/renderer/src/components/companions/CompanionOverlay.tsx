import { useEffect, useRef } from 'react'
import { useMotionPreferences } from '@/components/ui/motion'
import { cn } from '@/lib/class-names'
import {
  companionFrameSize,
  drawCompanionFrame,
  resetCompanionCanvas,
  type CompanionSpecies
} from './companion-art'
import { useCompanionSpecies, useCompanionsEnabled } from './companions-preference'

const COMPANION_TICK_MS = 160

/** Pixel size for the perched companion: 2px cells keep the sprite crisp at a modest 48×36. */
const PERCH_PIXEL_SIZE = 2

/** Click-through companion canvas. Pauses offscreen, when hidden, and under reduced motion. */
export function CompanionOverlay({
  species,
  pixelSize = PERCH_PIXEL_SIZE,
  className
}: {
  species: CompanionSpecies
  pixelSize?: number
  className?: string
}): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { reducedMotion, reduceEffects } = useMotionPreferences()
  const still = reducedMotion || reduceEffects

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    let tick = 0
    let frameId: number | null = null
    let lastPaintAt = 0
    let pageVisible =
      typeof document === 'undefined' ? true : document.visibilityState === 'visible'
    let onScreen = true

    const paint = (): void => {
      drawCompanionFrame(canvas, species, tick, still, pixelSize)
    }
    const stop = (): void => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId)
        frameId = null
      }
    }
    const shouldRun = (): boolean => !still && pageVisible && onScreen
    const onFrame = (now: number): void => {
      frameId = null
      if (!shouldRun()) {
        return
      }
      if (now - lastPaintAt >= COMPANION_TICK_MS) {
        lastPaintAt = now
        tick += 1
        paint()
      }
      start()
    }
    const start = (): void => {
      if (frameId !== null || !shouldRun()) {
        return
      }
      frameId = window.requestAnimationFrame(onFrame)
    }
    const sync = (): void => {
      stop()
      paint()
      start()
    }
    const onVisibilityChange = (): void => {
      pageVisible = document.visibilityState === 'visible'
      sync()
    }

    let observer: IntersectionObserver | null = null
    if (typeof IntersectionObserver !== 'undefined' && container) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0]
          if (!entry) {
            return
          }
          onScreen = entry.isIntersecting
          sync()
        },
        { threshold: 0.01 }
      )
      observer.observe(container)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    sync()

    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      observer?.disconnect()
      resetCompanionCanvas(canvas)
    }
  }, [species, still, pixelSize])
  const frame = companionFrameSize(pixelSize)

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-companions-overlay=""
      className={cn('pointer-events-none select-none', className)}
    >
      <canvas
        ref={canvasRef}
        data-companions-canvas=""
        style={{ width: frame.width, height: frame.height, imageRendering: 'pixelated' }}
      />
    </div>
  )
}

/**
 * Pi's companion sits on the top edge of the chat composer — the place you work with Pi —
 * instead of floating over arbitrary app chrome. On by default; hidden once turned off.
 * The host must be a positioned, zero-height anchor at the composer stack's top edge.
 */
export function CompanionPerch(): React.JSX.Element | null {
  const enabled = useCompanionsEnabled()
  const species = useCompanionSpecies()
  if (!enabled) {
    return null
  }
  return <CompanionOverlay species={species} className="absolute right-6 bottom-[-6px] z-10" />
}

/** Zero-height anchor on the chat dock's top edge; Pi's companion perches here. */
export function CompanionPerchAnchor(): React.JSX.Element {
  return (
    <div className="relative h-0" data-companion-perch="">
      <CompanionPerch />
    </div>
  )
}

/** @deprecated Root-corner mount kept for fixtures; the app perches companions on the composer. */
export const CompanionsCorner = CompanionPerch
