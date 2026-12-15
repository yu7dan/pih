// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CompanionsCorner } from './CompanionOverlay'
import {
  COMPANIONS_ENABLED_STORAGE_KEY,
  readCompanionsEnabled,
  setCompanionsEnabled
} from './companions-preference'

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

function fakeCanvasContext(): CanvasRenderingContext2D {
  return {
    fillStyle: '',
    imageSmoothingEnabled: true,
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn()
  } as unknown as CanvasRenderingContext2D
}

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = []
  disconnect = vi.fn()
  observe = vi.fn()
  unobserve = vi.fn()
  takeRecords = (): IntersectionObserverEntry[] => []
  root = null
  rootMargin = ''
  thresholds = [0.01]
  constructor(public callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.instances.push(this)
  }
}

beforeEach(() => {
  window.localStorage.clear()
  FakeIntersectionObserver.instances = []
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCanvasContext())
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('companions preference', () => {
  it('defaults on, persists opt-out, and toggles the mounted corner overlay', () => {
    expect(readCompanionsEnabled()).toBe(true)
    const restore = stubReducedMotion(false)
    try {
      const { container } = render(<CompanionsCorner />)
      expect(container.querySelector('[data-companions-overlay]')).not.toBeNull()

      act(() => setCompanionsEnabled(false))
      expect(window.localStorage.getItem(COMPANIONS_ENABLED_STORAGE_KEY)).toBe('0')
      expect(readCompanionsEnabled()).toBe(false)
      expect(container.querySelector('[data-companions-overlay]')).toBeNull()

      act(() => setCompanionsEnabled(true))
      expect(window.localStorage.getItem(COMPANIONS_ENABLED_STORAGE_KEY)).toBe('1')
      expect(container.querySelector('[data-companions-overlay]')).not.toBeNull()
    } finally {
      restore()
    }
  })

  it('cleans up animation frames, observers and canvas backing size on unmount', () => {
    const restore = stubReducedMotion(false)
    const requestFrameSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
    const cancelFrameSpy = vi.spyOn(window, 'cancelAnimationFrame')
    try {
      const { container, unmount } = render(<CompanionsCorner />)
      const canvas = container.querySelector<HTMLCanvasElement>('[data-companions-canvas]')
      expect(canvas).not.toBeNull()
      expect(canvas?.width).toBeGreaterThan(0)
      expect(FakeIntersectionObserver.instances).toHaveLength(1)
      expect(requestFrameSpy).toHaveBeenCalled()

      unmount()
      expect(cancelFrameSpy).toHaveBeenCalledWith(1)
      expect(FakeIntersectionObserver.instances[0]?.disconnect).toHaveBeenCalled()
      expect(canvas?.width).toBe(0)
      expect(canvas?.height).toBe(0)
    } finally {
      restore()
    }
  })

  it('does not schedule animation frames under reduced motion or reduced effects', () => {
    const restore = stubReducedMotion(true)
    const requestFrameSpy = vi.spyOn(window, 'requestAnimationFrame')
    try {
      render(<CompanionsCorner />)
      expect(requestFrameSpy).not.toHaveBeenCalled()
    } finally {
      restore()
    }
    cleanup()
    requestFrameSpy.mockClear()
    document.documentElement.setAttribute('data-reduce-effects', '')
    try {
      render(<CompanionsCorner />)
      expect(requestFrameSpy).not.toHaveBeenCalled()
    } finally {
      document.documentElement.removeAttribute('data-reduce-effects')
    }
  })
})
