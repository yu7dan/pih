// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: motion-engine.js (prefersReducedMotion, getMotionTier, hasLinearCss)

import {
  DEFAULT_AMBIENT_TIER,
  DEFAULT_MOTION_TIER,
  isAmbientTier,
  isMotionTier,
  normalizeAmbientTier,
  normalizeMotionTier,
  type AmbientTier,
  type MotionTier
} from './tiers'

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
export const MOTION_TIER_ATTRIBUTE = 'data-motion-tier'
export const AMBIENT_TIER_ATTRIBUTE = 'data-ambient-tier'
export const REDUCE_EFFECTS_ATTRIBUTE = 'data-reduce-effects'
export const OFFSCREEN_MOTION_SELECTOR = '[data-animation-offscreen], [data-row-offscreen]'

function documentOf(documentOverride?: Document | null): Document | null {
  if (documentOverride) {
    return documentOverride
  }
  return typeof document === 'undefined' ? null : document
}

/** Pih motion tier attribute values live on `<html>`; missing means default (`standard`). */
export function readDocumentMotionTier(documentOverride?: Document | null): MotionTier {
  const doc = documentOf(documentOverride)
  const value = doc?.documentElement?.getAttribute(MOTION_TIER_ATTRIBUTE)
  return normalizeMotionTier(value, DEFAULT_MOTION_TIER)
}

export function readDocumentAmbientTier(documentOverride?: Document | null): AmbientTier {
  const doc = documentOf(documentOverride)
  const value = doc?.documentElement?.getAttribute(AMBIENT_TIER_ATTRIBUTE)
  return normalizeAmbientTier(value, DEFAULT_AMBIENT_TIER)
}

/** True for the OS reduced-motion setting or a `data-motion-tier="off"` document override. */
export function readPrefersReducedMotion(
  override?: boolean,
  documentOverride?: Document | null
): boolean {
  if (typeof override === 'boolean') {
    return override
  }
  const doc = documentOf(documentOverride)
  if (isMotionTier(doc?.documentElement?.getAttribute(MOTION_TIER_ATTRIBUTE))) {
    if (doc?.documentElement?.getAttribute(MOTION_TIER_ATTRIBUTE) === 'off') {
      return true
    }
  }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return Boolean(window.matchMedia(REDUCED_MOTION_QUERY).matches)
}

export function readReduceEffects(documentOverride?: Document | null): boolean {
  const root = documentOf(documentOverride)?.documentElement
  if (!root?.hasAttribute(REDUCE_EFFECTS_ATTRIBUTE)) {
    return false
  }
  const raw = root.getAttribute(REDUCE_EFFECTS_ATTRIBUTE)
  return raw !== 'false' && raw !== '0'
}

export type MotionReadOptions = {
  /** Explicit setting; omitted reads `<html data-motion-tier>`. */
  tier?: unknown
  reducedMotion?: boolean
  document?: Document | null
}

/** Reduced motion always wins and maps to `off` while callers commit final state. */
export function readMotionTier(options: MotionReadOptions = {}): MotionTier {
  const doc = documentOf(options.document)
  const reduced = readPrefersReducedMotion(options.reducedMotion, doc)
  if (reduced) {
    return 'off'
  }
  if (options.tier !== undefined) {
    if (typeof options.tier === 'string' && !isMotionTier(options.tier)) {
      return readDocumentMotionTier(doc)
    }
    return normalizeMotionTier(options.tier, readDocumentMotionTier(doc))
  }
  return readDocumentMotionTier(doc)
}

export type AmbientReadOptions = MotionReadOptions

export function readAmbientTier(options: AmbientReadOptions = {}): AmbientTier {
  const doc = documentOf(options.document)
  const reduced = readPrefersReducedMotion(options.reducedMotion, doc)
  if (reduced) {
    return 'off'
  }
  if (options.tier !== undefined) {
    if (typeof options.tier === 'string' && !isAmbientTier(options.tier)) {
      return readDocumentAmbientTier(doc)
    }
    return normalizeAmbientTier(options.tier, readDocumentAmbientTier(doc))
  }
  return readDocumentAmbientTier(doc)
}

export function isDocumentHidden(documentOverride?: Document | null): boolean {
  return Boolean(documentOf(documentOverride)?.hidden)
}

/** Offscreen subtrees are marked by the shared offscreen observer or virtual-list rows. */
export function isMotionOffscreen(element: Element | null | undefined): boolean {
  if (!element || typeof element.closest !== 'function') {
    return false
  }
  return element.closest(OFFSCREEN_MOTION_SELECTOR) !== null
}

export function supportsLinearCss(): boolean {
  const css = typeof globalThis !== 'undefined' ? globalThis.CSS : undefined
  if (!css || typeof css.supports !== 'function') {
    return true
  }
  try {
    return css.supports('animation-timing-function', 'linear(0, 1)')
  } catch {
    return true
  }
}

/** Subscribes to OS reduced-motion and Pih document tier/effects attribute changes. */
export function subscribeMotionPreferences(
  onChange: () => void,
  documentOverride?: Document | null
): () => void {
  const doc = documentOf(documentOverride)
  if (!doc) {
    return () => {}
  }
  const root = doc.documentElement
  const mutationObserver =
    typeof MutationObserver === 'function' ? new MutationObserver(onChange) : null
  mutationObserver?.observe(root, {
    attributes: true,
    attributeFilter: [MOTION_TIER_ATTRIBUTE, AMBIENT_TIER_ATTRIBUTE, REDUCE_EFFECTS_ATTRIBUTE]
  })
  const media =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(REDUCED_MOTION_QUERY)
      : null
  media?.addEventListener?.('change', onChange)
  return () => {
    mutationObserver?.disconnect()
    media?.removeEventListener?.('change', onChange)
  }
}
