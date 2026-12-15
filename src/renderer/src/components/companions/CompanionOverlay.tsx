import { useEffect, useRef } from 'react'
import { useMotionPreferences } from '@/components/ui/motion'
import {
  COMPANION_FRAME,
  drawCompanionFrame,
  resetCompanionCanvas,
  type CompanionSpecies
} from './companion-art'
import { useCompanionSpecies, useCompanionsEnabled } from './companions-preference'

const COMPANION_TICK_MS = 160

/** Click-through corner companion. Pauses offscreen, when hidden, and under reduced motion. */
export function CompanionOverlay({ species }: { species: CompanionSpecies }): React.JSX.Element {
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
      drawCompanionFrame(canvas, species, tick, still)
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
  }, [species, still])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-companions-overlay=""
      className="pointer-events-none fixed bottom-8 right-3 z-20 select-none"
    >
      <canvas
        ref={canvasRef}
        data-companions-canvas=""
        style={{
          width: COMPANION_FRAME.width,
          height: COMPANION_FRAME.height,
          imageRendering: 'pixelated'
        }}
      />
    </div>
  )
}

/** Mounted from the status bar; on by default, renders nothing once the preference is turned off. */
export function CompanionsCorner(): React.JSX.Element | null {
  const enabled = useCompanionsEnabled()
  const species = useCompanionSpecies()
  if (!enabled) {
    return null
  }
  return <CompanionOverlay species={species} />
}
