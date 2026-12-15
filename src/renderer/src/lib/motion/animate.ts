// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: motion-engine.js (spring, stagger, glideIndicator, commitFinal)

import {
  isMotionOffscreen,
  readMotionTier,
  supportsLinearCss,
  type MotionReadOptions
} from './environment'
import { springLinear, type SpringLinearOptions } from './spring'
import { resolveMotionTier, type MotionTier } from './tiers'

export type SpringKeyframe = Keyframe
export type SpringKeyframes = SpringKeyframe[] | PropertyIndexedKeyframes

export type SpringHandle = {
  animation: Animation | null
  durationMs: number
  easing: string
  finished: Promise<void>
  cancel: () => void
}

export type SpringAnimateOptions = SpringLinearOptions &
  MotionReadOptions & {
    slot?: string
    delay?: number
    durationMs?: number
    fill?: FillMode
    interrupt?: 'cancel' | 'commit'
    commitFinal?: boolean
    commitOnFinish?: boolean
    applyReducedFinal?: boolean
    transformBox?: string
    transformOrigin?: string
  }

export type StaggerOptions = SpringAnimateOptions & {
  root?: ParentNode
  delayStep?: number
  stepMs?: number
  maxDelay?: number
  initialDelay?: number
}

export type StaggerGroup = {
  handles: SpringHandle[]
  finished: Promise<void>
  cancelAll: () => void
}

const FALLBACK_BEZIER = 'cubic-bezier(0.22, 1.25, 0.36, 1)'
const SLOT_ANIMS = new WeakMap<HTMLElement, Map<string, SpringHandle>>()

export function noopSpringHandle(durationMs = 0, easing = 'linear'): SpringHandle {
  return { animation: null, durationMs, easing, finished: Promise.resolve(), cancel: () => {} }
}

/** Writes the final keyframe to `element.style` without waiting for animation (reduced/off path). */
export function commitFinalSpringStyles(
  element: HTMLElement | null,
  keyframes: SpringKeyframes
): void {
  const style = element?.style
  if (!style || !keyframes) {
    return
  }
  const entries: [string, unknown][] = []
  if (Array.isArray(keyframes)) {
    const last = keyframes.at(-1)
    if (last) {
      for (const [property, value] of Object.entries(last)) {
        entries.push([property, value])
      }
    }
  } else if (typeof keyframes === 'object') {
    for (const [property, value] of Object.entries(keyframes)) {
      entries.push([property, Array.isArray(value) ? value.at(-1) : value])
    }
  }
  for (const [property, value] of entries) {
    if (
      property === 'offset' ||
      property === 'easing' ||
      property === 'composite' ||
      value == null
    ) {
      continue
    }
    try {
      Reflect.set(style, property, String(value))
    } catch {
      // Unsupported CSS property on a synthetic style object.
    }
  }
}

function slotMap(element: HTMLElement): Map<string, SpringHandle> {
  let slots = SLOT_ANIMS.get(element)
  if (!slots) {
    slots = new Map<string, SpringHandle>()
    SLOT_ANIMS.set(element, slots)
  }
  return slots
}

export function resolveAnimateTier(options: SpringAnimateOptions): MotionTier {
  if (typeof options.reducedMotion === 'boolean' || options.tier !== undefined) {
    if (options.reducedMotion) {
      return 'off'
    }
    return resolveMotionTier(options.tier, false, readMotionTier({ document: options.document }))
  }
  return readMotionTier(options)
}

/**
 * WAAPI spring animation with Pih tiers. `off`/reduced motion commits the final keyframe
 * instead of stalling, `subtle` shortens to a 120ms ease-out tween, and `standard`/`ultra`
 * use the sampled `linear()` spring easing when supported.
 */
export function animateSpring(
  element: HTMLElement | null,
  keyframes: SpringKeyframes,
  options: SpringAnimateOptions = {}
): SpringHandle {
  if (!element || !keyframes) {
    return noopSpringHandle()
  }
  const tier = resolveAnimateTier(options)
  const slot = options.slot ?? 'default'
  const slots = slotMap(element)
  const previous = slots.get(slot)
  if (previous) {
    try {
      if (options.interrupt === 'commit' && previous.animation) {
        previous.animation.commitStyles?.()
      }
      previous.cancel()
    } catch {
      // Already cancelled or detached.
    }
    slots.delete(slot)
  }
  const style = element.style
  if (options.transformBox && style) {
    style.transformBox = options.transformBox
  }
  if (options.transformOrigin && style) {
    style.transformOrigin = options.transformOrigin
  }
  const fill = options.fill ?? 'none'

  if (tier === 'off') {
    if (
      options.commitFinal !== false &&
      (fill === 'forwards' || fill === 'both' || options.applyReducedFinal)
    ) {
      commitFinalSpringStyles(element, keyframes)
    }
    return noopSpringHandle(0, 'step-end')
  }
  if (isMotionOffscreen(element)) {
    if (fill === 'forwards' || fill === 'both') {
      commitFinalSpringStyles(element, keyframes)
    }
    return noopSpringHandle(0, 'step-end')
  }

  const subtle = tier === 'subtle'
  const solved = subtle ? null : springLinear(options)
  const durationMs = subtle
    ? 120
    : Number.isFinite(options.durationMs)
      ? Math.max(16, Math.round(Number(options.durationMs)))
      : solved!.durationMs
  const easing = subtle ? 'ease-out' : supportsLinearCss() ? solved!.easing : FALLBACK_BEZIER
  const firstKeyframe = Array.isArray(keyframes) ? keyframes[0] : undefined
  const lastKeyframe = Array.isArray(keyframes) ? keyframes.at(-1) : undefined
  const useKeyframes: SpringKeyframes =
    subtle && Array.isArray(keyframes) && keyframes.length > 2 && firstKeyframe && lastKeyframe
      ? [firstKeyframe, lastKeyframe]
      : keyframes
  const delay = Math.max(0, Number(options.delay) || 0)
  if (typeof element.animate !== 'function') {
    if (fill === 'forwards' || fill === 'both') {
      commitFinalSpringStyles(element, useKeyframes)
    }
    return noopSpringHandle(durationMs, easing)
  }

  let animation: Animation | null = null
  try {
    animation = element.animate(useKeyframes, {
      duration: durationMs,
      delay,
      easing,
      fill
    })
  } catch {
    try {
      animation = element.animate(useKeyframes, {
        duration: Math.min(durationMs, 360),
        delay,
        easing: subtle ? 'ease-out' : FALLBACK_BEZIER,
        fill
      })
    } catch {
      if (fill === 'forwards' || fill === 'both') {
        commitFinalSpringStyles(element, useKeyframes)
      }
      return noopSpringHandle(durationMs, easing)
    }
  }
  const clear = (): void => {
    if (slots.get(slot) === handle) {
      slots.delete(slot)
    }
  }
  const finished = animation?.finished?.then
    ? animation.finished.then(() => {
        clear()
        if (options.commitOnFinish && animation) {
          try {
            animation.commitStyles?.()
            animation.cancel()
          } catch {
            // Ignore detached animations.
          }
        }
      }, clear)
    : Promise.resolve()
  const handle: SpringHandle = {
    animation,
    durationMs,
    easing,
    finished,
    cancel(): void {
      try {
        animation?.cancel()
      } catch {
        // Already cancelled.
      }
      clear()
    }
  }
  slots.set(slot, handle)
  return handle
}

function isElementLike(value: unknown): value is HTMLElement {
  return (
    typeof value === 'object' &&
    value !== null &&
    Reflect.get(value, 'nodeType') === 1 &&
    typeof Reflect.get(value, 'style') === 'object'
  )
}

function isIterable(value: unknown): value is Iterable<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, Symbol.iterator) === 'function'
  )
}

function normalizeElements(
  elements: string | HTMLElement | Iterable<HTMLElement> | null | undefined,
  root?: ParentNode
): HTMLElement[] {
  if (typeof elements === 'string') {
    const scope = root ?? (typeof document !== 'undefined' ? document : null)
    if (!scope) {
      return []
    }
    return Array.from(scope.querySelectorAll<HTMLElement>(elements))
  }
  if (!elements) {
    return []
  }
  if (isElementLike(elements)) {
    return [elements]
  }
  if (isIterable(elements)) {
    return Array.from(elements).filter(isElementLike)
  }
  return []
}

/** Staggers spring animations; `subtle` caps step/delay so short lists stay calm. */
export function staggerSpring(
  elements: string | HTMLElement | Iterable<HTMLElement> | null | undefined,
  keyframes:
    | SpringKeyframes
    | ((element: HTMLElement, index: number, count: number) => SpringKeyframes),
  options: StaggerOptions = {}
): StaggerGroup {
  const list = normalizeElements(elements, options.root)
  const tier = resolveAnimateTier(options)
  const rawStep = Math.min(400, Math.max(0, Number(options.delayStep ?? options.stepMs ?? 28)))
  const rawMax = Math.min(2000, Math.max(0, Number(options.maxDelay ?? 320)))
  const step = tier === 'off' ? 0 : tier === 'subtle' ? Math.min(rawStep, 16) : rawStep
  const initial = tier === 'off' ? 0 : Math.max(0, Number(options.initialDelay ?? 0))
  const maxDelay = tier === 'off' ? 0 : tier === 'subtle' ? Math.min(rawMax, 96) : rawMax
  const handles = list.map((element, index) =>
    animateSpring(
      element,
      typeof keyframes === 'function' ? keyframes(element, index, list.length) : keyframes,
      {
        stiffness: 360,
        damping: 28,
        ...options,
        delay: Math.min(maxDelay, initial + index * step),
        slot: options.slot ?? 'stagger'
      }
    )
  )
  return {
    handles,
    finished: Promise.all(handles.map((handle) => handle.finished)).then(() => undefined),
    cancelAll: () => {
      for (const handle of handles) {
        handle.cancel()
      }
    }
  }
}
