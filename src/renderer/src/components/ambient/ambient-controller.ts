// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: home-ripple-host.js (offscreen/hidden sleep, lifecycle, perf caps), conv-aura.js (phase driver)

import {
  ambientProfile,
  DEFAULT_AMBIENT_TIER,
  normalizeAmbientTier,
  readAmbientTier,
  readReduceEffects,
  type AmbientTier
} from '@/lib/motion'
import {
  advanceAuraState,
  computeAuraOptics,
  createAuraState,
  type AuraSessionState,
  type AuraState
} from './aura'
import { stillAuraOptics } from './ambient-aura-bridge'
import { buildAmbientStats } from './ambient-stats'
import { createAmbientEngine } from './ambient-engine'
import { ambientNow, bindAmbientEnvironment } from './ambient-environment'
import type {
  AmbientController,
  AmbientControllerOptions,
  AmbientControllerState,
  AmbientSleepReason
} from './ambient-types'

export function createAmbientController(options: AmbientControllerOptions): AmbientController {
  const doc = options.document ?? (typeof document === 'undefined' ? null : document)
  const win = options.window ?? doc?.defaultView ?? (typeof window === 'undefined' ? null : window)
  const nowOf = options.now ?? ambientNow
  const requestFrame =
    options.requestFrame ??
    ((callback: (timestamp: number) => void) => win?.requestAnimationFrame?.(callback) ?? 0)
  const cancelFrame =
    options.cancelFrame ??
    ((id: number) => {
      if (id) {
        win?.cancelAnimationFrame?.(id)
      }
    })
  const engine = (options.engineFactory ?? createAmbientEngine)({
    canvas: options.canvas,
    dark: options.dark,
    palette: options.palette,
    colors: options.colors
  })
  const interactive = options.interactive === true
  const auraStyle = options.auraStyle ?? 'subtle'
  let enabled = options.enabled !== false
  let tierOverride = options.tier
  let sessionState: AuraSessionState = options.sessionState ?? 'idle'
  let auraState: AuraState = createAuraState(nowOf())
  let state: AmbientControllerState = 'disabled'
  let sleepReason: AmbientSleepReason = ''
  let frameId = 0
  let lastFrameAt = 0
  let frames = 0
  let width = 0
  let height = 0
  let dpr = 1
  let hidden = Boolean(doc?.hidden)
  let offscreen = false
  let blurred = false
  let disposed = false

  const currentTier = (): AmbientTier => {
    if (options.reducedMotion || options.still) {
      return normalizeAmbientTier(tierOverride, DEFAULT_AMBIENT_TIER)
    }
    return readAmbientTier({ tier: tierOverride, document: doc })
  }
  const reducedMotion = (): boolean =>
    Boolean(options.reducedMotion) ||
    readAmbientTier({ tier: tierOverride, document: doc }) === 'off'
  const reduceEffects = (): boolean => Boolean(options.still) || readReduceEffects(doc)

  function stopLoop(): void {
    if (frameId) {
      cancelFrame(frameId)
      frameId = 0
    }
  }
  function enterSleep(reason: AmbientSleepReason): void {
    stopLoop()
    state = reason === 'disabled' || reason === 'tier-off' ? 'disabled' : 'sleeping'
    sleepReason = reason
    engine.sleep()
    engine.releaseBackingStore()
  }
  function ensureSize(): boolean {
    if (width <= 0 || height <= 0) {
      return false
    }
    const profile = ambientProfile(currentTier())
    engine.resize(width, height, dpr, profile.maxCells)
    return true
  }
  function drawStill(): void {
    if (!ensureSize()) {
      engine.sleep()
      return
    }
    engine.wake()
    engine.draw({
      now: 0,
      tier: currentTier(),
      still: true,
      reduceEffects: true,
      aura: stillAuraOptics(sessionState, options.dark === true, auraStyle)
    })
    engine.sleep()
  }
  function drawFrame(timestamp: number): void {
    const tier = currentTier()
    const now = Number.isFinite(timestamp) ? timestamp : nowOf()
    const advanced = advanceAuraState(auraState, {
      session: sessionState,
      now,
      focused: !blurred && !hidden
    })
    auraState = advanced.state
    if (advanced.sleeping) {
      enterSleep('idle')
      return
    }
    if (!ensureSize()) {
      enterSleep('hidden')
      return
    }
    const optics = computeAuraOptics(
      advanced.phase,
      auraState.phaseAt,
      now,
      options.dark === true,
      auraState.wasRunning,
      auraStyle
    )
    if (engine.draw({ now, tier, still: false, reduceEffects: false, aura: optics })) {
      frames += 1
    }
    lastFrameAt = now
    scheduleFrame()
  }
  function scheduleFrame(): void {
    if (frameId) {
      return
    }
    frameId = requestFrame((timestamp) => {
      frameId = 0
      const tier = currentTier()
      if (state !== 'running' || tier === 'off') {
        refresh()
        return
      }
      const profile = ambientProfile(tier)
      const now = Number.isFinite(timestamp) ? timestamp : nowOf()
      const gap = profile.minFrameGapMs
      if (lastFrameAt > 0 && gap > 0 && now - lastFrameAt < gap - 1) {
        scheduleFrame()
        return
      }
      drawFrame(now)
    })
  }

  function refresh(): void {
    if (disposed) {
      return
    }
    const tier = currentTier()
    if (!enabled) {
      enterSleep('disabled')
      return
    }
    if (tier === 'off') {
      enterSleep('tier-off')
      return
    }
    if (reducedMotion()) {
      stopLoop()
      state = 'still'
      sleepReason = options.reducedMotion ? 'reduced-motion' : ''
      drawStill()
      return
    }
    if (reduceEffects()) {
      stopLoop()
      state = 'still'
      sleepReason = 'reduced-effects'
      drawStill()
      return
    }
    if (hidden) {
      enterSleep('hidden')
      return
    }
    if (offscreen) {
      enterSleep('offscreen')
      return
    }
    if (blurred && options.pauseOnBlur !== false) {
      enterSleep('blur')
      return
    }
    engine.wake()
    state = 'running'
    sleepReason = ''
    if (!frameId) {
      scheduleFrame()
    }
  }

  function resize(nextWidth: number, nextHeight: number, nextDpr?: number): void {
    width = Math.max(0, nextWidth)
    height = Math.max(0, nextHeight)
    const resolvedDpr = nextDpr ?? (Number(win?.devicePixelRatio) || dpr || 1)
    dpr = Math.max(1, Math.min(4, resolvedDpr))
    if (state === 'still') {
      drawStill()
    } else if (state === 'running' && !frameId) {
      scheduleFrame()
    }
  }

  const unbindEnvironment = bindAmbientEnvironment({
    document: doc,
    window: win,
    canvas: options.canvas,
    host: options.host,
    interactive,
    observeIntersection: options.observeIntersection !== false,
    pauseOnBlur: options.pauseOnBlur !== false,
    handlers: {
      onVisibility: (nextHidden) => {
        hidden = nextHidden
        refresh()
      },
      onBlur: () => {
        blurred = true
        refresh()
      },
      onFocus: () => {
        blurred = false
        refresh()
      },
      onOffscreen: (next) => {
        offscreen = next
        refresh()
      },
      onResize: resize,
      onPointerMove: (x, y) => {
        if (interactive && state === 'running') {
          engine.skimmer(x, y, 0.5)
        }
      },
      onPointerDown: (x, y) => {
        if (interactive && state === 'running') {
          engine.disturb(x, y)
        }
      },
      onPreferencesChange: refresh
    }
  })

  return {
    refresh,
    resize,
    setTier: (tier) => {
      tierOverride = tier
      refresh()
    },
    setEnabled: (next) => {
      enabled = next
      refresh()
    },
    setSessionState: (next) => {
      sessionState = next
      if (state === 'still') {
        drawStill()
      }
    },
    getStats: () =>
      buildAmbientStats({
        state,
        sleepReason,
        tier: currentTier(),
        engine,
        frames,
        width,
        height,
        dpr,
        interactive
      }),
    getEngine: () => engine,
    dispose(): void {
      if (disposed) {
        return
      }
      disposed = true
      stopLoop()
      unbindEnvironment()
      engine.dispose()
      state = 'disposed'
      sleepReason = 'disposed'
    }
  }
}
