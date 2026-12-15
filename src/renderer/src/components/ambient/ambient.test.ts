// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'

import {
  AURA_COMPLETE_MS,
  AURA_ERROR_MS,
  AURA_IDLE_MS,
  AURA_LONG_COMPLETE_MS,
  AURA_LONG_THRESHOLD_MS,
  AURA_START_MS,
  advanceAuraState,
  computeAuraOptics,
  createAuraState,
  type AuraPhase
} from './aura'
import { stillAuraOptics } from './ambient-aura-bridge'
import { createAmbientController } from './ambient-controller'
import { fractalNoise, glyphIndex, hash2d, parseCssColorToRgb, valueNoise } from './ripple-noise'
import { createWaveField } from './ripple-wave-field'

function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const gradient = { addColorStop: () => {} }
  const context = {
    fillStyle: '',
    font: '',
    textBaseline: '',
    setTransform: () => {},
    clearRect: () => {},
    fillRect: () => {},
    fillText: () => {},
    createRadialGradient: () => gradient,
    beginPath: () => {},
    arc: () => {},
    fill: () => {}
  }
  Object.defineProperty(canvas, 'getContext', { configurable: true, value: () => context })
  return canvas
}

function createScheduler(): {
  requestFrame: (callback: (timestamp: number) => void) => number
  cancelFrame: (id: number) => void
  runFrame: (timestamp: number) => number
  pending: () => number
  cancelled: number[]
} {
  let nextId = 1
  const frames = new Map<number, (timestamp: number) => void>()
  const cancelled: number[] = []
  return {
    requestFrame: (callback) => {
      const id = nextId
      nextId += 1
      frames.set(id, callback)
      return id
    },
    cancelFrame: (id) => {
      cancelled.push(id)
      frames.delete(id)
    },
    runFrame: (timestamp) => {
      const entries = [...frames.entries()]
      frames.clear()
      for (const [, callback] of entries) {
        callback(timestamp)
      }
      return entries.length
    },
    pending: () => frames.size,
    cancelled
  }
}

const originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden')

afterEach(() => {
  if (originalHidden) {
    Object.defineProperty(document, 'hidden', originalHidden)
  } else {
    Reflect.deleteProperty(document, 'hidden')
  }
})

describe('ripple field math', () => {
  it('is deterministic and bounded', () => {
    expect(hash2d(1, 2)).toBe(hash2d(1, 2))
    for (let index = 0; index < 32; index += 1) {
      const hash = hash2d(index * 13, index * 7)
      expect(hash).toBeGreaterThanOrEqual(0)
      expect(hash).toBeLessThan(1)
      const noise = fractalNoise(index * 1.7, index * 0.9)
      expect(noise).toBeGreaterThanOrEqual(0)
      expect(noise).toBeLessThanOrEqual(1)
      expect(valueNoise(index, index)).toBeGreaterThanOrEqual(0)
      const glyph = glyphIndex(index, index + 1, 3)
      expect(Number.isInteger(glyph)).toBe(true)
      expect(glyph).toBeGreaterThanOrEqual(0)
      expect(glyph).toBeLessThan(62)
    }
    expect(parseCssColorToRgb('#abc')).toEqual([170, 187, 204])
    expect(parseCssColorToRgb('#112233')).toEqual([17, 34, 51])
    expect(parseCssColorToRgb('rgba(10, 20, 30, 0.5)')).toEqual([10, 20, 30])
    expect(parseCssColorToRgb('nope')).toBeNull()
  })

  it('propagates and then settles a deterministic wave field', () => {
    const first = createWaveField(18, 8, () => 0.5)
    const second = createWaveField(18, 8, () => 0.5)
    expect(Array.from(first.height)).toEqual(Array.from(second.height))
    first.disturb(4, 3, { duration: 0.2, delay: 0, radiusScale: 1, amplitudeScale: 1 })
    second.disturb(4, 3, { duration: 0.2, delay: 0, radiusScale: 1, amplitudeScale: 1 })
    first.advance(0.05)
    second.advance(0.05)
    expect(first.active()).toBe(true)
    expect(first.height.some((value) => value !== 0)).toBe(true)
    expect(Array.from(first.height)).toEqual(Array.from(second.height))
    first.skimmer(8, 4, 0.8)
    expect(first.active()).toBe(true)
    for (let index = 0; index < 260; index += 1) {
      first.advance(0.05)
    }
    expect(first.active()).toBe(false)
    expect(Math.max(...Array.from(first.height).map((value) => Math.abs(value)))).toBeLessThan(1e-4)
    const empty = createWaveField(0, -4, () => 0.5)
    empty.disturb(1, 1)
    empty.skimmer(1, 1, 0.5)
    empty.advance(0.02)
    expect(empty.active()).toBe(false)
  })
})

describe('aura phase machine and optics', () => {
  it('computes bounded optics for every phase and style', () => {
    const phases: AuraPhase[] = [
      'idle',
      'start',
      'running',
      'awaiting-decision',
      'decision-clear',
      'error-halted',
      'long-task-complete',
      'focus-fade',
      'complete'
    ]
    for (const phase of phases) {
      for (const style of ['subtle', 'balanced', 'vivid'] as const) {
        const optics = computeAuraOptics(phase, 0, 500, true, true, style)
        expect(Number.isFinite(optics.strength)).toBe(true)
        expect(Number.isFinite(optics.reach)).toBe(true)
        expect(optics.reach).toBeGreaterThanOrEqual(0.08)
        expect(optics.reach).toBeLessThanOrEqual(0.98)
        expect(Number.isFinite(optics.surge)).toBe(true)
      }
    }
  })

  it('maps working/needs-input/error/done sessions to stable phases', () => {
    const initial = createAuraState(0)
    const start = advanceAuraState(initial, { session: 'working', now: 10 })
    expect(start.phase).toBe('start')
    const running = advanceAuraState(start.state, {
      session: 'working',
      now: 10 + AURA_START_MS + 1
    })
    expect(running.phase).toBe('running')
    expect(running.sleeping).toBe(false)

    const longRun = advanceAuraState(createAuraState(1000), { session: 'working', now: 1000 })
    const longRunning = advanceAuraState(longRun.state, {
      session: 'working',
      now: 1000 + AURA_START_MS + 1
    })
    const done = advanceAuraState(longRunning.state, {
      session: 'done',
      now: 1000 + AURA_LONG_THRESHOLD_MS + AURA_START_MS + 10
    })
    expect(done.phase).toBe('long-task-complete')
    const settled = advanceAuraState(done.state, {
      session: 'done',
      now: 1000 + AURA_LONG_THRESHOLD_MS + AURA_START_MS + 10 + AURA_LONG_COMPLETE_MS + 1
    })
    expect(settled.phase).toBe('idle')
    expect(settled.sleeping).toBe(true)

    const awaiting = advanceAuraState(running.state, { session: 'needs-input', now: 20000 })
    expect(awaiting.phase).toBe('awaiting-decision')
    const clear = advanceAuraState(awaiting.state, { session: 'idle', now: 20100 })
    expect(clear.phase).toBe('decision-clear')
    const cleared = advanceAuraState(clear.state, { session: 'idle', now: 20100 + 401 })
    expect(cleared.phase).toBe('idle')
    expect(cleared.sleeping).toBe(true)

    const error = advanceAuraState(initial, { session: 'error', now: 100 })
    expect(error.phase).toBe('error-halted')
    const afterError = advanceAuraState(error.state, {
      session: 'idle',
      now: 100 + AURA_ERROR_MS + 1
    })
    expect(afterError.phase).toBe('idle')

    const shortDone = advanceAuraState(createAuraState(0), { session: 'working', now: 0 })
    const shortRunning = advanceAuraState(shortDone.state, {
      session: 'working',
      now: AURA_START_MS + 1
    })
    const complete = advanceAuraState(shortRunning.state, { session: 'done', now: 2000 })
    expect(complete.phase).toBe('complete')
    const afterComplete = advanceAuraState(complete.state, {
      session: 'done',
      now: 2000 + AURA_COMPLETE_MS + 1
    })
    expect(afterComplete.phase).toBe('idle')
    expect(afterComplete.sleeping).toBe(true)

    expect(stillAuraOptics('working', true, 'subtle')).toEqual(
      stillAuraOptics('working', true, 'subtle')
    )
    void AURA_IDLE_MS
  })
})

describe('ambient controller lifecycle', () => {
  it('runs the full Prism ambient tier with pointer interaction on by default', () => {
    const canvas = createCanvas()
    const scheduler = createScheduler()
    const controller = createAmbientController({
      canvas,
      sessionState: 'working',
      observeIntersection: false,
      pauseOnBlur: false,
      now: () => 0,
      requestFrame: scheduler.requestFrame,
      cancelFrame: scheduler.cancelFrame
    })
    controller.resize(320, 200, 1)
    controller.refresh()
    expect(controller.getStats().state).toBe('running')
    expect(controller.getStats().tier).toBe('ultra')
    expect(controller.getStats().maxFps).toBe(60)
    expect(controller.getStats().interactive).toBe(true)
    controller.dispose()
  })

  it('runs with tier frame caps, pauses on hidden tabs, and resumes', () => {
    const canvas = createCanvas()
    const scheduler = createScheduler()
    const controller = createAmbientController({
      canvas,
      tier: 'standard',
      sessionState: 'working',
      observeIntersection: false,
      pauseOnBlur: false,
      now: () => 0,
      requestFrame: scheduler.requestFrame,
      cancelFrame: scheduler.cancelFrame
    })
    controller.resize(320, 200, 2)
    controller.refresh()
    expect(controller.getStats().state).toBe('running')
    expect(controller.getStats().maxFps).toBe(30)
    expect(controller.getStats().minFrameGapMs).toBe(33)
    expect(scheduler.pending()).toBe(1)

    scheduler.runFrame(1000)
    expect(controller.getStats().frames).toBeGreaterThanOrEqual(1)
    expect(canvas.width).toBe(640)
    expect(
      controller.getEngine().getSize().columns * controller.getEngine().getSize().rows
    ).toBeLessThanOrEqual(4200)
    scheduler.runFrame(1010)
    const framesAfterGap = controller.getStats().frames
    scheduler.runFrame(1050)
    expect(controller.getStats().frames).toBeGreaterThan(framesAfterGap)
    expect(controller.getStats().frames).toBe(framesAfterGap + 1)

    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(controller.getStats().state).toBe('sleeping')
    expect(controller.getStats().sleepReason).toBe('hidden')
    expect(controller.getEngine().isReleased()).toBe(true)
    expect(canvas.width).toBe(0)
    expect(scheduler.pending()).toBe(0)

    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(controller.getStats().state).toBe('running')
    expect(scheduler.pending()).toBe(1)
    scheduler.runFrame(1100)
    expect(canvas.width).toBe(640)

    controller.dispose()
    expect(controller.getStats().state).toBe('disposed')
    expect(controller.getEngine().isReleased()).toBe(true)
    expect(canvas.width).toBe(0)
    expect(scheduler.cancelled.length).toBeGreaterThan(0)
    controller.dispose()
  })

  it('draws one static final frame under reduced motion or reduced effects and respects tier off', () => {
    const canvas = createCanvas()
    const scheduler = createScheduler()
    const controller = createAmbientController({
      canvas,
      tier: 'ultra',
      reducedMotion: true,
      sessionState: 'working',
      observeIntersection: false,
      pauseOnBlur: false,
      requestFrame: scheduler.requestFrame,
      cancelFrame: scheduler.cancelFrame
    })
    controller.resize(240, 120, 1)
    controller.refresh()
    expect(controller.getStats().state).toBe('still')
    expect(controller.getStats().sleepReason).toBe('reduced-motion')
    expect(controller.getStats().frames).toBe(0)
    expect(scheduler.pending()).toBe(0)
    expect(controller.getEngine().isSleeping()).toBe(true)
    expect(canvas.width).toBe(240)
    expect(controller.getStats().maxFps).toBe(60)

    controller.setTier('off')
    expect(controller.getStats().state).toBe('disabled')
    expect(controller.getStats().sleepReason).toBe('tier-off')
    expect(controller.getEngine().isReleased()).toBe(true)
    expect(canvas.width).toBe(0)
    controller.dispose()

    const stillCanvas = createCanvas()
    const stillController = createAmbientController({
      canvas: stillCanvas,
      tier: 'subtle',
      still: true,
      observeIntersection: false,
      pauseOnBlur: false,
      requestFrame: scheduler.requestFrame,
      cancelFrame: scheduler.cancelFrame
    })
    stillController.resize(160, 80, 1)
    stillController.refresh()
    expect(stillController.getStats().state).toBe('still')
    expect(stillController.getStats().sleepReason).toBe('reduced-effects')
    expect(stillController.getStats().maxFps).toBe(15)
    stillController.dispose()
  })

  it('pauses offscreen via IntersectionObserver and disconnects observers on dispose', () => {
    const canvas = createCanvas()
    const scheduler = createScheduler()
    const originalObserver = globalThis.IntersectionObserver
    type TestObserverCallback = (entries: { isIntersecting: boolean }[]) => void
    const observerState: { callback: TestObserverCallback | null } = { callback: null }
    let disconnected = false
    class FakeObserver {
      constructor(cb: TestObserverCallback) {
        observerState.callback = cb
      }
      observe(): void {}
      disconnect(): void {
        disconnected = true
      }
      unobserve(): void {}
      takeRecords(): unknown[] {
        return []
      }
    }
    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      value: FakeObserver
    })
    try {
      const controller = createAmbientController({
        canvas,
        tier: 'standard',
        sessionState: 'working',
        pauseOnBlur: false,
        requestFrame: scheduler.requestFrame,
        cancelFrame: scheduler.cancelFrame
      })
      controller.resize(200, 100, 1)
      controller.refresh()
      expect(controller.getStats().state).toBe('running')
      observerState.callback?.([{ isIntersecting: false }])
      expect(controller.getStats().state).toBe('sleeping')
      expect(controller.getStats().sleepReason).toBe('offscreen')
      expect(controller.getEngine().isReleased()).toBe(true)
      observerState.callback?.([{ isIntersecting: true }])
      expect(controller.getStats().state).toBe('running')
      controller.dispose()
      expect(disconnected).toBe(true)
      expect(controller.getStats().state).toBe('disposed')
    } finally {
      Object.defineProperty(globalThis, 'IntersectionObserver', {
        configurable: true,
        value: originalObserver
      })
    }
  })
})
