// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: smooth-caret.js (measureSnapshot, applyMutations, getMetrics, resEd)

import {
  caretTypingDurationMs,
  computeCaretBox,
  computeCaretMetrics,
  snapDevicePx,
  SMOOTH_CARET_ATTRIBUTE,
  SMOOTH_CARET_CLASS,
  SMOOTH_CARET_HOST_ATTRIBUTE,
  SMOOTH_CARET_TYPING_ATTRIBUTE,
  SMOOTH_CARET_VISIBLE_ATTRIBUTE,
  type CaretBox,
  type CaretInputKind,
  type CaretMetrics,
  type CaretSnapshot
} from './smooth-caret-geometry'

export type CaretDomAdapterOptions = {
  document: () => Document | null
  isReducedMotion: () => boolean
  isComposing: () => boolean
  requestFrame: (callback: () => void) => number
  editorSelector?: string
}

export type CaretDomAdapter = {
  measureSnapshot: () => CaretSnapshot[]
  applyMutations: (snapshot: CaretSnapshot[], typing: boolean, inputKind: CaretInputKind) => void
  setInvalidate: (callback: () => void) => void
  clearOverlays: () => void
  teardown: () => void
}

const DEFAULT_EDITOR_SELECTOR = '[data-pih-caret-editor], [contenteditable="true"], textarea'
const EMPTY_BOX: CaretBox = { collapsed: false, left: 0, top: 0, height: 0 }

function readCaretMetrics(element: HTMLElement): CaretMetrics {
  if (typeof getComputedStyle !== 'function') {
    return computeCaretMetrics()
  }
  const style = getComputedStyle(element)
  const fontSize = Number.parseFloat(style.fontSize) || 14
  const lineHeight = Number.parseFloat(style.lineHeight) || fontSize * 1.5
  return computeCaretMetrics(fontSize, lineHeight)
}

function editorIsEmpty(editor: HTMLElement): boolean {
  const tag = editor.tagName
  if (tag === 'TEXTAREA' || tag === 'INPUT') {
    const value: unknown = Reflect.get(editor, 'value')
    return typeof value === 'string' && value.length === 0
  }
  return !(editor.textContent ?? '').replace(/[\u200b\ufeff]/g, '')
}

function validRect(rect: DOMRect | null | undefined): DOMRect | null {
  return rect && rect.width >= 0 && rect.height >= 0 ? rect : null
}

export function createCaretDomAdapter(options: CaretDomAdapterOptions): CaretDomAdapter {
  const carets = new WeakMap<HTMLElement, HTMLElement>()
  let observed = new WeakSet<Element>()
  let resizeObserver: ResizeObserver | null = null
  let typingTimer = 0
  let invalidate: (() => void) | null = null

  const setInvalidate = (callback: () => void): void => {
    invalidate = callback
  }
  const observeHost = (host: HTMLElement): void => {
    if (observed.has(host) || typeof ResizeObserver !== 'function') {
      return
    }
    if (!resizeObserver) {
      resizeObserver = new ResizeObserver(() => invalidate?.())
    }
    resizeObserver.observe(host)
    observed.add(host)
  }
  const caretFor = (host: HTMLElement): HTMLElement | null => {
    const cached = carets.get(host)
    if (cached?.isConnected) {
      return cached
    }
    const currentDoc = options.document()
    if (!currentDoc) {
      return null
    }
    host.setAttribute(SMOOTH_CARET_HOST_ATTRIBUTE, '1')
    const caret = currentDoc.createElement('div')
    caret.className = SMOOTH_CARET_CLASS
    caret.setAttribute('aria-hidden', 'true')
    host.appendChild(caret)
    carets.set(host, caret)
    return caret
  }
  const clearTypingTimer = (): void => {
    if (typingTimer) {
      clearTimeout(typingTimer)
      typingTimer = 0
    }
  }
  const hideCaret = (caret: HTMLElement | null): void => {
    caret?.removeAttribute(SMOOTH_CARET_VISIBLE_ATTRIBUTE)
    caret?.removeAttribute(SMOOTH_CARET_TYPING_ATTRIBUTE)
  }

  function findEditors(): HTMLElement[] {
    const currentDoc = options.document()
    if (!currentDoc) {
      return []
    }
    return Array.from(
      currentDoc.querySelectorAll<HTMLElement>(options.editorSelector ?? DEFAULT_EDITOR_SELECTOR)
    )
  }

  function measureSnapshot(): CaretSnapshot[] {
    const currentDoc = options.document()
    if (!currentDoc || options.isReducedMotion() || options.isComposing()) {
      return []
    }
    const active = currentDoc.activeElement
    const selection = currentDoc.getSelection?.()
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null
    const snapshot: CaretSnapshot[] = []
    for (const editor of findEditors()) {
      const host = editor.parentElement
      if (!host) {
        continue
      }
      if (host.getAttribute(SMOOTH_CARET_HOST_ATTRIBUTE) !== '1') {
        host.setAttribute(SMOOTH_CARET_HOST_ATTRIBUTE, '1')
      }
      observeHost(host)
      const focused = active === editor || Boolean(active && editor.contains(active))
      if (!focused) {
        snapshot.push({ editor, host, focused: false, box: EMPTY_BOX })
        continue
      }
      const metrics = readCaretMetrics(editor)
      const editorRect = editor.getBoundingClientRect()
      const hostRect = host.getBoundingClientRect()
      const isEmpty = editorIsEmpty(editor)
      let rangeRect: DOMRect | null = null
      if (range && range.collapsed && editor.contains(range.startContainer)) {
        const rects = range.getClientRects?.()
        rangeRect = validRect(rects?.length ? rects[0] : range.getBoundingClientRect())
      } else if (range && !range.collapsed && editor.contains(range.startContainer)) {
        snapshot.push({ editor, host, focused: true, box: EMPTY_BOX })
        continue
      }
      const box = computeCaretBox({
        editorRect,
        editorClientWidth: editor.clientWidth,
        editorClientHeight: editor.clientHeight,
        editorScrollHeight: editor.scrollHeight,
        hostRect,
        hostClientLeft: host.clientLeft,
        hostClientTop: host.clientTop,
        hostScrollLeft: host.scrollLeft,
        hostScrollTop: host.scrollTop,
        hostClientWidth: host.clientWidth,
        rangeRect,
        metrics,
        isEmpty
      })
      snapshot.push({ editor, host, focused: true, box })
    }
    return snapshot
  }

  function applyMutations(
    snapshot: CaretSnapshot[],
    typing: boolean,
    inputKind: CaretInputKind
  ): void {
    const currentDoc = options.document()
    if (!currentDoc || snapshot.length === 0) {
      return
    }
    const dpr = Number(currentDoc.defaultView?.devicePixelRatio) || 1
    for (const entry of snapshot) {
      const caret = caretFor(entry.host)
      if (!caret) {
        continue
      }
      if (!entry.focused || !entry.box.collapsed) {
        hideCaret(caret)
        entry.editor.removeAttribute(SMOOTH_CARET_ATTRIBUTE)
        continue
      }
      const hostRect = entry.host.getBoundingClientRect()
      const x = snapDevicePx(
        entry.box.left - hostRect.left - entry.host.clientLeft + entry.host.scrollLeft,
        dpr
      )
      const y = snapDevicePx(
        entry.box.top - hostRect.top - entry.host.clientTop + entry.host.scrollTop,
        dpr
      )
      const height = Math.max(15, snapDevicePx(entry.box.height, dpr))
      const style = caret.style
      style.transform = `translate3d(${x}px, ${y}px, 0)`
      style.height = `${height}px`
      style.transition = 'none'
      options.requestFrame(() => {
        if (caret.isConnected) {
          style.transition = ''
        }
      })
      caret.setAttribute(SMOOTH_CARET_VISIBLE_ATTRIBUTE, '1')
      entry.editor.setAttribute(SMOOTH_CARET_ATTRIBUTE, '1')
      const duration =
        inputKind === 'none'
          ? typing
            ? caretTypingDurationMs('edit')
            : 0
          : caretTypingDurationMs(inputKind)
      if (duration > 0) {
        caret.setAttribute(SMOOTH_CARET_TYPING_ATTRIBUTE, '1')
        clearTypingTimer()
        typingTimer =
          currentDoc.defaultView?.setTimeout(() => {
            typingTimer = 0
            if (caret.isConnected) {
              caret.removeAttribute(SMOOTH_CARET_TYPING_ATTRIBUTE)
            }
          }, duration) ?? 0
      }
    }
  }

  function clearOverlays(): void {
    const currentDoc = options.document()
    clearTypingTimer()
    if (!currentDoc) {
      return
    }
    for (const caret of currentDoc.querySelectorAll(`.${SMOOTH_CARET_CLASS}`)) {
      caret.remove()
    }
    for (const node of currentDoc.querySelectorAll(`[${SMOOTH_CARET_ATTRIBUTE}]`)) {
      node.removeAttribute(SMOOTH_CARET_ATTRIBUTE)
    }
    for (const node of currentDoc.querySelectorAll(`[${SMOOTH_CARET_HOST_ATTRIBUTE}]`)) {
      node.removeAttribute(SMOOTH_CARET_HOST_ATTRIBUTE)
    }
  }

  function teardown(): void {
    clearTypingTimer()
    resizeObserver?.disconnect()
    resizeObserver = null
    observed = new WeakSet<Element>()
    clearOverlays()
  }

  return {
    measureSnapshot,
    applyMutations,
    setInvalidate,
    clearOverlays,
    teardown
  }
}
