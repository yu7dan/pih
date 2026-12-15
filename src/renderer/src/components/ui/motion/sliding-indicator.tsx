import * as React from 'react'

import { readPrefersReducedMotion, supportsLinearCss } from '@/lib/motion/environment'
import { springLinear } from '@/lib/motion/spring'
import { useMotionPreferences } from './use-motion-tier'
import { cn } from '@/lib/class-names'

const INDICATOR_VARIANT_CLASSES = {
  plain: 'rounded-md bg-background',
  tabs: 'rounded-md border border-transparent bg-background shadow-sm dark:border-input dark:bg-input/30',
  thumb: 'rounded-sm bg-card shadow-xs inset-ring-1 inset-ring-foreground/12',
  rail: 'rounded-full bg-background shadow-xs',
  'rail-mark': 'rounded-full bg-foreground/70'
} as const

type SlidingIndicatorVariant = keyof typeof INDICATOR_VARIANT_CLASSES

// Vertical rails use a thin centered marker instead of a full-box pill.
const RAIL_MARK_WIDTH = 2
const RAIL_MARK_HEIGHT = 28

const DEFAULT_ACTIVE_SELECTOR =
  '[data-state="active"], [data-state="on"], [aria-selected="true"], [aria-current="page"], [data-sliding-active="true"], [data-active="true"]'

type IndicatorGeometry = {
  x: number
  y: number
  width: number
  height: number
}

function readCssNumber(el: HTMLElement, property: string, fallback: number): number {
  if (typeof getComputedStyle !== 'function') {
    return fallback
  }
  const parsed = Number.parseFloat(getComputedStyle(el).getPropertyValue(property))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function readCssEasing(el: HTMLElement, property: string, fallback: string): string {
  if (typeof getComputedStyle !== 'function') {
    return fallback
  }
  return getComputedStyle(el).getPropertyValue(property).trim() || fallback
}

/** Geometry of the active item relative to the indicator's padding box. */
export function computeIndicatorGeometry(
  container: HTMLElement,
  active: HTMLElement
): IndicatorGeometry {
  const containerRect = container.getBoundingClientRect()
  const activeRect = active.getBoundingClientRect()
  const rectMeasured =
    containerRect.width > 0 ||
    containerRect.height > 0 ||
    activeRect.width > 0 ||
    activeRect.height > 0
  if (!rectMeasured && (container.offsetWidth > 0 || active.offsetWidth > 0)) {
    return {
      x: active.offsetLeft,
      y: active.offsetTop,
      width: active.offsetWidth,
      height: active.offsetHeight
    }
  }
  return {
    x: activeRect.left - containerRect.left - container.clientLeft + container.scrollLeft,
    y: activeRect.top - containerRect.top - container.clientTop + container.scrollTop,
    width: activeRect.width,
    height: activeRect.height
  }
}

type SlidingIndicatorProps = {
  /** Positioned container whose active descendant the pill tracks. */
  containerRef: React.RefObject<HTMLElement | null>
  className?: string
  /** Selector for the active item; defaults to Radix active states and aria-current. */
  activeSelector?: string
  /** Vertical rails travel on the y axis and use a top scale origin. */
  axis?: 'horizontal' | 'vertical'
  /** Re-measure when the active value changes even if no DOM attribute mutation is observed. */
  activeKey?: string | number | null
  /** Inset the pill from the active item's edges. */
  inset?: number
  /** Leave the indicator hidden (for example on a line/header tab variant). */
  disabled?: boolean
  /** Owned surface treatment so callers do not restyle the pill. */
  variant?: SlidingIndicatorVariant
}

/**
 * Layout-ID-free sliding active pill: tracks the active item with a ResizeObserver and
 * MutationObserver, then animates only transform geometry (translate3d + scaleX).
 * Falls back to instant geometry when ResizeObserver, WAAPI, or motion is unavailable.
 */
function SlidingIndicator({
  containerRef,
  className,
  activeSelector = DEFAULT_ACTIVE_SELECTOR,
  axis = 'horizontal',
  activeKey,
  inset = 0,
  disabled = false,
  variant = 'plain'
}: SlidingIndicatorProps): React.JSX.Element {
  const indicatorRef = React.useRef<HTMLSpanElement>(null)
  const geometryRef = React.useRef<IndicatorGeometry | null>(null)
  const frameRef = React.useRef<number | null>(null)
  const mountedRef = React.useRef(false)
  const { motionTier } = useMotionPreferences()
  const reduced = motionTier === 'off'

  const measure = React.useCallback(
    (animate: boolean): void => {
      const container = containerRef.current
      const indicator = indicatorRef.current
      if (!container || !indicator) {
        return
      }
      if (disabled) {
        indicator.dataset.ready = 'false'
        geometryRef.current = null
        return
      }
      const active = container.querySelector<HTMLElement>(activeSelector)
      if (!active) {
        indicator.dataset.ready = 'false'
        geometryRef.current = null
        return
      }

      const raw = computeIndicatorGeometry(container, active)
      const next: IndicatorGeometry =
        variant === 'rail-mark'
          ? {
              x: raw.x + 2,
              y: raw.y + Math.max(0, (raw.height - RAIL_MARK_HEIGHT) / 2),
              width: RAIL_MARK_WIDTH,
              height: RAIL_MARK_HEIGHT
            }
          : {
              x: raw.x + inset,
              y: raw.y + inset,
              width: Math.max(raw.width - inset * 2, 0),
              height: Math.max(raw.height - inset * 2, 0)
            }
      const previous = geometryRef.current
      geometryRef.current = next

      indicator.style.width = `${next.width}px`
      indicator.style.height = `${next.height}px`
      const finalTransform = `translate3d(${next.x}px, ${next.y}px, 0) scaleX(1)`
      indicator.style.transform = finalTransform
      indicator.dataset.ready = 'true'

      const offscreen = container.closest('[data-animation-offscreen], [data-row-offscreen]')
      if (
        !animate ||
        !previous ||
        reduced ||
        offscreen ||
        readPrefersReducedMotion() ||
        typeof indicator.animate !== 'function'
      ) {
        return
      }

      const scaleX = previous.width > 0 && next.width > 0 ? previous.width / next.width : 1
      const fromTransform = `translate3d(${previous.x}px, ${previous.y}px, 0) scaleX(${scaleX})`
      if (fromTransform === finalTransform) {
        return
      }
      const spring = motionTier === 'subtle' ? null : springLinear({ preset: 'indicator' })
      const duration = spring
        ? spring.durationMs
        : readCssNumber(indicator, '--motion-duration-fast', 120)
      const easing = spring
        ? supportsLinearCss()
          ? spring.easing
          : readCssEasing(indicator, '--motion-ease-spring-soft', 'cubic-bezier(0.22, 1, 0.36, 1)')
        : readCssEasing(indicator, '--motion-ease-out', 'ease-out')
      try {
        indicator.animate([{ transform: fromTransform }, { transform: finalTransform }], {
          duration,
          easing
        })
      } catch {
        // Older engines reject linear() easings; the final geometry is already applied.
      }
    },
    [activeSelector, containerRef, disabled, inset, motionTier, reduced, variant]
  )

  React.useLayoutEffect(() => {
    const animate = mountedRef.current
    mountedRef.current = true
    measure(animate)
  }, [activeKey, measure])

  React.useEffect(() => {
    const container = containerRef.current
    if (!container || disabled) {
      return
    }
    if (!geometryRef.current) {
      measure(false)
    }
    const scheduleMeasure = (animate: boolean): void => {
      if (frameRef.current !== null) {
        return
      }
      const view = container.ownerDocument.defaultView
      const run = (): void => {
        frameRef.current = null
        measure(animate)
      }
      if (view && typeof view.requestAnimationFrame === 'function') {
        frameRef.current = view.requestAnimationFrame(run)
      } else {
        run()
      }
    }

    const onMutation = (): void => scheduleMeasure(true)
    let mutationObserver: MutationObserver | null = null
    if (typeof MutationObserver === 'function') {
      mutationObserver = new MutationObserver(onMutation)
      mutationObserver.observe(container, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          'data-state',
          'data-active',
          'data-sliding-active',
          'aria-selected',
          'aria-current'
        ]
      })
    }

    const view = container.ownerDocument.defaultView
    const ResizeObserverImpl =
      view && 'ResizeObserver' in view
        ? view.ResizeObserver
        : typeof ResizeObserver === 'function'
          ? ResizeObserver
          : undefined
    let resizeObserver: ResizeObserver | null = null
    const observeTargets = (): void => {
      if (!ResizeObserverImpl) {
        return
      }
      if (!resizeObserver) {
        resizeObserver = new ResizeObserverImpl(() => scheduleMeasure(false))
      }
      resizeObserver.disconnect()
      resizeObserver.observe(container)
      for (const child of container.children) {
        if (child instanceof HTMLElement) {
          resizeObserver.observe(child)
        }
      }
    }
    observeTargets()

    const onWindowResize = (): void => scheduleMeasure(false)
    view?.addEventListener('resize', onWindowResize)

    return () => {
      mutationObserver?.disconnect()
      resizeObserver?.disconnect()
      view?.removeEventListener('resize', onWindowResize)
      if (frameRef.current !== null && view) {
        view.cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }
  }, [activeKey, containerRef, disabled, measure])

  return (
    <span
      ref={indicatorRef}
      aria-hidden="true"
      data-slot="sliding-indicator"
      data-motion="sliding-indicator"
      data-axis={axis}
      className={cn(
        'pointer-events-none absolute top-0 left-0 z-0 origin-left opacity-0 transition-opacity duration-[var(--motion-duration-fast)] ease-[var(--motion-ease-out)] will-change-transform data-[ready=true]:opacity-100 motion-reduce:transition-none',
        INDICATOR_VARIANT_CLASSES[variant],
        className
      )}
    />
  )
}

export { SlidingIndicator }
export type { SlidingIndicatorProps, SlidingIndicatorVariant }
