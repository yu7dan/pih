import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { cn } from '@/lib/class-names'
import { usePrefersReducedMotion } from '@/hooks/theme/usePrefersReducedMotion'

const INDICATOR_HEIGHT = 28

/**
 * Sliding active marker for the vertical activity rail. Seam: swap for Packet B's
 * `SlidingIndicator` once `components/ui/motion/**` merges.
 */
export function ActivityBarSideIndicator({
  containerRef,
  activeId,
  itemCount
}: {
  containerRef: RefObject<HTMLDivElement | null>
  activeId: string | undefined
  itemCount: number
}): React.JSX.Element | null {
  const reduced = usePrefersReducedMotion()
  const [top, setTop] = useState<number | null>(null)
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container || !activeId) {
      setTop(null)
      return
    }
    const measure = (): void => {
      const target = container.querySelector<HTMLElement>(
        `[data-activity-item-id="${activeId.replace(/["\\]/g, '\\$&')}"]`
      )
      setTop(target ? target.offsetTop + (target.offsetHeight - INDICATOR_HEIGHT) / 2 : null)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    return () => observer.disconnect()
  }, [containerRef, activeId, itemCount])

  useEffect(() => {
    if (ready) {
      return
    }
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [ready])

  if (top === null) {
    return null
  }
  return (
    <span
      aria-hidden="true"
      data-activity-bar-indicator=""
      className={cn(
        'pointer-events-none absolute top-0 left-0.5 z-10 h-7 w-0.5 rounded-full bg-foreground/70',
        ready && !reduced && 'transition-transform duration-200 ease-out'
      )}
      style={{ transform: `translate3d(0, ${top}px, 0)` }}
    />
  )
}

export function ActivityBarSideRail({
  activeId,
  itemCount,
  children
}: {
  activeId: string | undefined
  itemCount: number
  children: ReactNode
}): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center w-10 min-w-[40px] bg-app-canvas side-activity-bar-windows-inset"
    >
      <ActivityBarSideIndicator
        containerRef={containerRef}
        activeId={activeId}
        itemCount={itemCount}
      />
      {children}
    </div>
  )
}
