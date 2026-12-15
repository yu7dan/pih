// @vitest-environment happy-dom
import * as React from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { RollingCount } from './rolling-count'
import { SlidingIndicator } from './sliding-indicator'
import { readMotionPreferences } from './use-motion-tier'

afterEach(cleanup)

function stubReducedMotion(matches: boolean): () => void {
  const original = window.matchMedia
  window.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? matches : false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false
  })) as typeof window.matchMedia
  return () => {
    window.matchMedia = original
  }
}

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({})
  } as DOMRect
}

describe('RollingCount', () => {
  it('renders the final value as plain text without digit columns under reduced motion', () => {
    const restore = stubReducedMotion(true)
    try {
      const { container, rerender } = render(<RollingCount value={42} />)
      expect(container.textContent).toBe('42')
      expect(container.querySelector('[data-digit-column]')).toBeNull()
      expect(container.querySelector('[style*="translate3d"]')).toBeNull()

      rerender(<RollingCount value={128} />)
      expect(container.textContent).toBe('128')
      expect(container.querySelector('[data-digit-column]')).toBeNull()
    } finally {
      restore()
    }
  })
})

describe('SlidingIndicator', () => {
  it('falls back to synchronous geometry without ResizeObserver', () => {
    const originalResizeObserver = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver')
    const originalWindowResizeObserver = Object.getOwnPropertyDescriptor(window, 'ResizeObserver')
    const originalGetRect = HTMLElement.prototype.getBoundingClientRect
    Reflect.deleteProperty(globalThis, 'ResizeObserver')
    Reflect.deleteProperty(window, 'ResizeObserver')
    HTMLElement.prototype.getBoundingClientRect = function measureRect(this: HTMLElement) {
      if (this.dataset.testid === 'track') {
        return rect(0, 0, 200, 32)
      }
      if (this.getAttribute('data-state') === 'active') {
        return rect(12, 4, 80, 24)
      }
      return rect(0, 0, 0, 0)
    }

    try {
      function Harness(): React.JSX.Element {
        const trackRef = React.useRef<HTMLDivElement>(null)
        return (
          <div ref={trackRef} data-testid="track" style={{ position: 'relative' }}>
            <SlidingIndicator containerRef={trackRef} />
            <button type="button" data-state="active">
              One
            </button>
            <button type="button">Two</button>
          </div>
        )
      }

      const { container } = render(<Harness />)
      const indicator = container.querySelector<HTMLElement>('[data-slot="sliding-indicator"]')
      expect(indicator).not.toBeNull()
      expect(indicator?.dataset.ready).toBe('true')
      expect(indicator?.style.transform).toBe('translate3d(12px, 4px, 0) scaleX(1)')
      expect(indicator?.style.width).toBe('80px')
      expect(indicator?.style.height).toBe('24px')
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalGetRect
      if (originalResizeObserver) {
        Object.defineProperty(globalThis, 'ResizeObserver', originalResizeObserver)
      }
      if (originalWindowResizeObserver) {
        Object.defineProperty(window, 'ResizeObserver', originalWindowResizeObserver)
      }
    }
  })
})

describe('readMotionPreferences', () => {
  it('maps Pih document tiers and reduced motion to effective motion/ambient defaults', () => {
    document.documentElement.removeAttribute('data-motion-tier')
    document.documentElement.removeAttribute('data-ambient-tier')
    document.documentElement.removeAttribute('data-reduce-effects')
    try {
      const defaults = readMotionPreferences(document)
      expect(defaults.motionTier).toBe('ultra')
      expect(defaults.ambientTier).toBe('ultra')
      expect(defaults.reducedMotion).toBe(false)
      expect(defaults.reduceEffects).toBe(false)

      document.documentElement.setAttribute('data-motion-tier', 'standard')
      document.documentElement.setAttribute('data-ambient-tier', 'standard')
      const standard = readMotionPreferences(document)
      expect(standard.motionTier).toBe('standard')
      expect(standard.ambientTier).toBe('standard')

      document.documentElement.setAttribute('data-motion-tier', 'off')
      const reduced = readMotionPreferences(document)
      expect(reduced.motionTier).toBe('off')
      expect(reduced.ambientTier).toBe('off')
      expect(reduced.reducedMotion).toBe(true)

      document.documentElement.setAttribute('data-motion-tier', 'ultra')
      document.documentElement.setAttribute('data-ambient-tier', 'subtle')
      document.documentElement.setAttribute('data-reduce-effects', '')
      const custom = readMotionPreferences(document)
      expect(custom.motionTier).toBe('ultra')
      expect(custom.ambientTier).toBe('subtle')
      expect(custom.reduceEffects).toBe(true)
    } finally {
      document.documentElement.removeAttribute('data-motion-tier')
      document.documentElement.removeAttribute('data-ambient-tier')
      document.documentElement.removeAttribute('data-reduce-effects')
    }
  })
})
