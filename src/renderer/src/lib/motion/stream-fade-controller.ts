// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: stream-choreography.js (stepHighlightFade, enqueueFadeRange, scheduleFadeStep)

import {
  canCoalesceStreamFade,
  fadeBucketForAge,
  hasVisibleStreamText,
  isStreamFadeComplete,
  MAX_STREAM_FADE_RANGES,
  nextStreamFadeDueAt,
  STREAM_FADE_STEP_MS,
  STREAM_FADE_STEPS,
  STREAM_HIGHLIGHT_NAMES,
  type StreamFadeItem,
  type StreamFadeOptions,
  type StreamHighlightBackend,
  type StreamHighlightBucket
} from './stream-fade'

export type StreamFadeController = {
  enqueue: (node: Text, start: number, end: number, now?: number) => boolean
  step: (now: number) => void
  clear: () => void
  dispose: () => void
  activeCount: () => number
  isAnimating: () => boolean
}

type HighlightRegistryLike = Pick<StreamHighlightBackend, 'get' | 'set'>

function isHighlightRegistry(value: unknown): value is HighlightRegistryLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'get') === 'function' &&
    typeof Reflect.get(value, 'set') === 'function'
  )
}

function isHighlightConstructor(value: unknown): value is new () => StreamHighlightBucket {
  return typeof value === 'function'
}

function defaultBackend(): StreamHighlightBackend | null {
  const css: unknown = Reflect.get(globalThis, 'CSS')
  const registry = typeof css === 'object' && css !== null ? Reflect.get(css, 'highlights') : null
  const HighlightCtor: unknown = Reflect.get(globalThis, 'Highlight')
  if (!isHighlightRegistry(registry) || !isHighlightConstructor(HighlightCtor)) {
    return null
  }
  return {
    create: () => new HighlightCtor(),
    get: (name) => registry.get(name),
    set: (name, bucket) => registry.set(name, bucket)
  }
}

function performanceNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

/**
 * Progressive `CSS.highlights` ink fade: new streaming text is split into five
 * fading buckets with zero wrapper nodes. Disabled/reduced-motion/hidden tabs
 * clear immediately and leave the final readable text untouched.
 */
export function createStreamFadeController(options: StreamFadeOptions = {}): StreamFadeController {
  let items: StreamFadeItem[] = []
  let buckets: StreamHighlightBucket[] | null = null
  let frameId = 0
  let timerId = 0
  let nextDueAt = 0
  let disposed = false

  const doc = (): Document | null =>
    options.document ?? (typeof document === 'undefined' ? null : document)
  const nowOf = options.now ?? performanceNow
  const requestFrame =
    options.requestFrame ??
    ((callback: (timestamp: number) => void) =>
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame(callback) : 0)
  const cancelFrame =
    options.cancelFrame ??
    ((id: number) => {
      if (id && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(id)
      }
    })
  const scheduleTimeout =
    options.setTimeout ??
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: browser timers return numeric ids; Node typings return a compatible Timeout handle.
    ((callback, ms) => setTimeout(callback, ms) as unknown as number)
  const cancelTimeout = options.clearTimeout ?? ((id: number) => clearTimeout(id))
  const isEnabled = (): boolean => !disposed && (options.isEnabled ? options.isEnabled() : true)
  const resolveBackend = (): StreamHighlightBackend | null =>
    options.backend === undefined ? defaultBackend() : options.backend

  const clearTimer = (): void => {
    if (timerId) {
      cancelTimeout(timerId)
      timerId = 0
    }
  }
  const getBuckets = (): StreamHighlightBucket[] | null => {
    const backend = resolveBackend()
    if (!backend) {
      return null
    }
    if (!buckets) {
      buckets = STREAM_HIGHLIGHT_NAMES.map((name) => {
        return backend.get(name) ?? backend.create()
      })
      STREAM_HIGHLIGHT_NAMES.forEach((name, index) => {
        const bucket = buckets?.[index]
        if (bucket && backend.get(name) !== bucket) {
          backend.set(name, bucket)
        }
      })
    }
    return buckets
  }
  const dropItem = (item: StreamFadeItem): void => {
    if (buckets && item.bucket >= 0 && item.bucket < STREAM_FADE_STEPS) {
      try {
        buckets[item.bucket].delete(item.range)
      } catch {
        // Range may already be detached.
      }
    }
    item.bucket = -1
  }
  const clear = (): void => {
    clearTimer()
    cancelFrame(frameId)
    frameId = 0
    nextDueAt = 0
    for (const item of items) {
      dropItem(item)
    }
    items = []
  }
  const canStep = (): boolean => {
    const currentDoc = doc()
    return isEnabled() && items.length > 0 && !currentDoc?.hidden
  }
  const scheduleStep = (now: number, useTimer: boolean): void => {
    if (!isEnabled() || items.length === 0) {
      return
    }
    if (doc()?.hidden) {
      clear()
      return
    }
    if (frameId) {
      return
    }
    const delay = nextDueAt > 0 ? nextDueAt - now : 0
    if (useTimer && delay > 18 && typeof setTimeout === 'function') {
      if (timerId) {
        return
      }
      timerId = scheduleTimeout(
        () => {
          timerId = 0
          if (!canStep()) {
            clear()
            return
          }
          frameId = requestFrame(step)
          if (!frameId) {
            clear()
          }
        },
        Math.max(8, Math.round(delay - 6))
      )
      return
    }
    clearTimer()
    frameId = requestFrame(step)
    if (!frameId) {
      clear()
    }
  }

  function step(timestamp: number): void {
    clearTimer()
    frameId = 0
    if (!canStep()) {
      clear()
      return
    }
    const now = Number.isFinite(timestamp) ? timestamp : nowOf()
    if (nextDueAt > 0 && now < nextDueAt - 1) {
      scheduleStep(now, true)
      return
    }
    const currentBuckets = getBuckets()
    if (!currentBuckets) {
      clear()
      return
    }
    let writeIndex = 0
    let earliestDue = Infinity
    for (const item of items) {
      const age = Math.max(0, now - item.at)
      const alive = item.node.isConnected !== false
      if (!alive || item.node.data.length < item.end || isStreamFadeComplete(age)) {
        dropItem(item)
        continue
      }
      const bucket = fadeBucketForAge(age)
      if (item.bucket !== bucket) {
        dropItem(item)
        try {
          currentBuckets[bucket].add(item.range)
          item.bucket = bucket
        } catch {
          continue
        }
      }
      const due = nextStreamFadeDueAt(item)
      if (due < earliestDue) {
        earliestDue = due
      }
      items[writeIndex] = item
      writeIndex += 1
    }
    items.length = writeIndex
    if (writeIndex > 0) {
      nextDueAt = Number.isFinite(earliestDue) ? earliestDue : 0
      scheduleStep(now, false)
    } else {
      clear()
    }
  }

  function enqueue(node: Text, start: number, end: number, nowArg?: number): boolean {
    if (!isEnabled() || !node || end <= start) {
      return false
    }
    const currentDoc = doc()
    if (!currentDoc || currentDoc.hidden) {
      return false
    }
    const currentBuckets = getBuckets()
    if (!currentBuckets) {
      return false
    }
    const raw = node.data
    if (end > raw.length || !hasVisibleStreamText(raw, start, end)) {
      return false
    }
    const now = nowArg ?? nowOf()
    const previous = items.at(-1)
    if (canCoalesceStreamFade(previous, node, start, end, now)) {
      previous!.end = end
      previous!.range.setEnd(node, end)
      return true
    }
    if (items.length >= MAX_STREAM_FADE_RANGES) {
      const old = items.shift()
      if (old) {
        dropItem(old)
      }
    }
    try {
      const range = currentDoc.createRange()
      range.setStart(node, start)
      range.setEnd(node, end)
      currentBuckets[0].add(range)
      items.push({ node, start, end, range, bucket: 0, at: now })
      const due = now + STREAM_FADE_STEP_MS
      if (!nextDueAt || due < nextDueAt) {
        nextDueAt = due
        clearTimer()
      }
      scheduleStep(now, false)
      return true
    } catch {
      return false
    }
  }

  return {
    enqueue,
    step,
    clear,
    dispose(): void {
      if (disposed) {
        return
      }
      disposed = true
      clear()
      buckets = null
    },
    activeCount: () => items.length,
    isAnimating: () => frameId !== 0 || timerId !== 0
  }
}
