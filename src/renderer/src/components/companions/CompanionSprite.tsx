import { useEffect, useRef } from 'react'
import {
  COMPANION_FRAME,
  drawCompanionFrame,
  resetCompanionCanvas,
  type CompanionSpecies
} from './companion-art'
import { useMotionPreferences } from '@/components/ui/motion'

/** Static pixel companion frame shared by fixtures and the live overlay. */
export function CompanionSprite({
  species,
  tick = 0,
  reducedMotion
}: {
  species: CompanionSpecies
  tick?: number
  reducedMotion?: boolean
}): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const motion = useMotionPreferences()
  const still = reducedMotion ?? motion.reducedMotion
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    drawCompanionFrame(canvas, species, tick, still)
    return () => resetCompanionCanvas(canvas)
  }, [species, tick, still])
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-companions-sprite={species}
      style={{
        width: COMPANION_FRAME.width,
        height: COMPANION_FRAME.height,
        imageRendering: 'pixelated'
      }}
    />
  )
}
