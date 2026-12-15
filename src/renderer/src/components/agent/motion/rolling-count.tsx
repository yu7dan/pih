import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/class-names'
import { readPrefersReducedMotion } from '@/hooks/theme/usePrefersReducedMotion'

const DEFAULT_DURATION_MS = 260

function prefersStillCounts(): boolean {
  return (
    readPrefersReducedMotion() ||
    (typeof document !== 'undefined' &&
      document.documentElement.dataset.reduceEffects !== undefined)
  )
}

/** Tween a numeric counter toward its new value; reduced motion jumps straight to the final count. */
export function RollingCount({
  value,
  format = String,
  durationMs = DEFAULT_DURATION_MS,
  className
}: {
  value: number
  format?: (value: number) => string
  durationMs?: number
  className?: string
}): React.JSX.Element {
  const [shown, setShown] = useState(value)
  const previousRef = useRef(value)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    const from = previousRef.current
    previousRef.current = value
    if (from === value) {
      return
    }
    if (prefersStillCounts()) {
      setShown(value)
      return
    }
    const start = performance.now()
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - start) / durationMs)
      // Ease-out cubic approximates the spring's decisive start and settle.
      const eased = 1 - (1 - progress) ** 3
      setShown(Math.round(from + (value - from) * eased))
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick)
      }
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }
  }, [value, durationMs])

  return (
    <span data-motion-count="" className={cn('tabular-nums', className)}>
      {format(shown)}
    </span>
  )
}
