// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: smooth-caret.js (createSmoothCaretController, createTypingShedBridge)

import { readMotionTier, readPrefersReducedMotion } from './environment'
import { createCaretDomAdapter } from './smooth-caret-dom'
import {
  classifyCaretInput,
  shouldAnimateCaretInput,
  type CaretInputEvent,
  type CaretInputKind,
  type CaretSnapshot
} from './smooth-caret-geometry'

export type SmoothCaretOptions = {
  document?: Document | null
  /** Marks the editor(s) to track. Defaults to Pih editable surfaces, not host selectors. */
  editorSelector?: string
  isEnabled?: () => boolean
  isReducedMotion?: () => boolean
  bindSelection?: boolean
  requestFrame?: (callback: () => void) => number
  cancelFrame?: (id: number) => void
}

export type SmoothCaretController = {
  measureSnapshot: () => CaretSnapshot[]
  applyMutations: (snapshot: CaretSnapshot[], typing?: boolean) => void
  sync: (typing?: boolean) => void
  schedule: (typing?: boolean) => void
  notifyInput: (event: CaretInputEvent | null, target?: Element | null) => CaretInputKind
  notifySelectionChange: () => void
  invalidateLayout: () => void
  teardown: () => void
  dispose: () => void
  isComposing: () => boolean
}

export type { CaretSnapshot } from './smooth-caret-geometry'

/**
 * FastDOM smooth caret: `measureSnapshot` only reads geometry/selection, `applyMutations`
 * only writes transforms/attributes. Reduced motion disables the overlay; IME composition
 * hides it so the native caret keeps working.
 */
export function createSmoothCaretController(
  options: SmoothCaretOptions = {}
): SmoothCaretController {
  let frameId = 0
  let disposed = false
  let composing = false
  let bound = false
  let lastInputKind: CaretInputKind = 'none'
  let pendingTyping = false

  const doc = (): Document | null =>
    options.document ?? (typeof document === 'undefined' ? null : document)
  const win = (): Window | null => doc()?.defaultView ?? null
  const isEnabled = (): boolean => !disposed && (options.isEnabled ? options.isEnabled() : true)
  const isReducedMotion = (): boolean => {
    if (options.isReducedMotion) {
      return options.isReducedMotion()
    }
    return readPrefersReducedMotion() || readMotionTier({ document: doc() }) === 'off'
  }
  const requestFrame =
    options.requestFrame ??
    ((callback: () => void) => win()?.requestAnimationFrame?.(callback) ?? 0)
  const cancelFrame =
    options.cancelFrame ??
    ((id: number) => {
      if (id) {
        win()?.cancelAnimationFrame?.(id)
      }
    })
  const adapter = createCaretDomAdapter({
    document: doc,
    isReducedMotion,
    isComposing: () => composing,
    requestFrame,
    editorSelector: options.editorSelector
  })
  adapter.setInvalidate(() => invalidateLayout())

  function hideForComposition(): void {
    adapter.clearOverlays()
  }

  function measureSnapshot(): CaretSnapshot[] {
    if (!isEnabled()) {
      return []
    }
    if (isReducedMotion() || composing) {
      adapter.clearOverlays()
      return []
    }
    return adapter.measureSnapshot()
  }

  function applyMutations(snapshot: CaretSnapshot[], typing = false): void {
    if (disposed) {
      teardown()
      return
    }
    if (!isEnabled() || isReducedMotion() || composing) {
      adapter.clearOverlays()
      return
    }
    adapter.applyMutations(snapshot, typing, lastInputKind)
  }

  function sync(typing = pendingTyping): void {
    pendingTyping = false
    if (!isEnabled()) {
      adapter.teardown()
      return
    }
    cancelFrame(frameId)
    frameId = 0
    applyMutations(measureSnapshot(), typing)
  }

  function schedule(typing = false): void {
    if (!isEnabled()) {
      return
    }
    pendingTyping ||= typing
    if (frameId) {
      return
    }
    const id = requestFrame(() => {
      frameId = 0
      sync()
    })
    if (id) {
      frameId = id
    } else {
      sync()
    }
  }

  function invalidateLayout(): void {
    schedule(false)
  }

  function notifyInput(event: CaretInputEvent | null, _target?: Element | null): CaretInputKind {
    const kind = classifyCaretInput(event)
    lastInputKind = kind
    if (kind === 'composing') {
      composing = true
      hideForComposition()
      return kind
    }
    if (kind === 'ime-commit') {
      composing = false
    }
    if (kind === 'none') {
      return kind
    }
    if (isReducedMotion()) {
      adapter.clearOverlays()
      return kind
    }
    schedule(shouldAnimateCaretInput(kind, false))
    return kind
  }

  function notifySelectionChange(): void {
    if (!isEnabled()) {
      return
    }
    if (composing) {
      hideForComposition()
      return
    }
    schedule()
  }

  function teardown(): void {
    cancelFrame(frameId)
    frameId = 0
    pendingTyping = false
    adapter.teardown()
  }

  function attach(): void {
    if (bound || disposed) {
      return
    }
    bound = true
    doc()?.addEventListener('selectionchange', notifySelectionChange)
    win()?.addEventListener('resize', invalidateLayout)
    schedule()
  }
  function detach(): void {
    if (!bound) {
      return
    }
    bound = false
    doc()?.removeEventListener('selectionchange', notifySelectionChange)
    win()?.removeEventListener('resize', invalidateLayout)
  }

  if (options.bindSelection !== false) {
    attach()
  }

  return {
    measureSnapshot,
    applyMutations,
    sync,
    schedule,
    notifyInput,
    notifySelectionChange,
    invalidateLayout,
    teardown,
    dispose(): void {
      if (disposed) {
        return
      }
      disposed = true
      detach()
      teardown()
    },
    isComposing: () => composing
  }
}
