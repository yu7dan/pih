import { useLayoutEffect, useState, type RefObject } from 'react'
import { cn } from '@/lib/class-names'
import { usePrefersReducedMotion } from '@/hooks/theme/usePrefersReducedMotion'
import { MOTION_DURATION_BASE, MOTION_EASE_SPRING_SOFT } from './motion-tokens'

type IndicatorGeometry = {
  x: number
  y: number
  scaleX: number
  scaleY: number
}

const sameGeometry = (a: IndicatorGeometry | null, b: IndicatorGeometry | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.scaleX - b.scaleX) < 0.001 &&
    Math.abs(a.scaleY - b.scaleY) < 0.001)

/**
 * A compositor-only transformation pill that glides behind the active item of a list.
 * The container must be the positioned containing block and paint the indicator below its rows.
 */
export function SlidingIndicator({
  containerRef,
  activeKey,
  activeAttribute = 'data-motion-active',
  activeValue = 'true',
  className,
  inset = 0
}: {
  containerRef: RefObject<HTMLElement | null>
  activeKey: string | number | null
  activeAttribute?: string
  activeValue?: string
  className?: string
  /** Inset the pill inside the active item's box, in px. */
  inset?: number
}): React.JSX.Element | null {
  const reducedMotion = usePrefersReducedMotion()
  const [geometry, setGeometry] = useState<IndicatorGeometry | null>(null)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }
    let frame = 0
    let lastActive: HTMLElement | null = null
    const selector = `[${activeAttribute}="${activeValue}"]`
    const measure = (): void => {
      const active = container.querySelector<HTMLElement>(selector)
      if (active !== lastActive) {
        if (lastActive) {
          observer?.unobserve(lastActive)
        }
        lastActive = active
        if (active) {
          observer?.observe(active)
        }
      }
      const contentWidth = container.clientWidth
      const contentHeight = container.clientHeight
      if (
        !active ||
        active.getClientRects().length === 0 ||
        contentWidth <= 0 ||
        contentHeight <= 0
      ) {
        setGeometry((previous) => (previous === null ? previous : null))
        return
      }
      const containerRect = container.getBoundingClientRect()
      const activeRect = active.getBoundingClientRect()
      const width = Math.max(0, activeRect.width - inset * 2)
      const height = Math.max(0, activeRect.height - inset * 2)
      const next: IndicatorGeometry = {
        x:
          activeRect.left -
          containerRect.left -
          container.clientLeft +
          inset +
          container.scrollLeft,
        y: activeRect.top - containerRect.top - container.clientTop + inset + container.scrollTop,
        scaleX: width / contentWidth,
        scaleY: height / contentHeight
      }
      setGeometry((previous) => (sameGeometry(previous, next) ? previous : next))
    }
    const schedule = (): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule())
    observer?.observe(container)
    const mutations =
      typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => schedule())
    mutations?.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [activeAttribute, 'hidden', 'aria-expanded']
    })
    measure()
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      mutations?.disconnect()
    }
  }, [containerRef, activeKey, activeAttribute, activeValue, inset])

  if (!geometry) {
    return null
  }
  return (
    <span
      aria-hidden="true"
      data-motion-indicator=""
      className={cn(
        'pointer-events-none absolute top-0 left-0 -z-10 h-full w-full origin-top-left will-change-transform',
        className
      )}
      style={{
        transform: `translate3d(${geometry.x}px, ${geometry.y}px, 0) scale(${geometry.scaleX}, ${geometry.scaleY})`,
        ...(reducedMotion
          ? {}
          : {
              transitionProperty: 'transform',
              transitionDuration: MOTION_DURATION_BASE,
              transitionTimingFunction: MOTION_EASE_SPRING_SOFT
            })
      }}
    />
  )
}
