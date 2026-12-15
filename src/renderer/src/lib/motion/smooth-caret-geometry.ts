// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: smooth-caret.js (snapDevicePx, getMetrics, mBox, createTypingShedBridge IME rules)

export const SMOOTH_CARET_CLASS = 'pih-smooth-caret'
export const SMOOTH_CARET_ATTRIBUTE = 'data-pih-smooth-caret'
export const SMOOTH_CARET_HOST_ATTRIBUTE = 'data-pih-caret-host'
export const SMOOTH_CARET_VISIBLE_ATTRIBUTE = 'data-pih-caret-visible'
export const SMOOTH_CARET_TYPING_ATTRIBUTE = 'data-pih-caret-typing'

export type CaretRect = {
  left: number
  top: number
  width?: number
  height?: number
  right?: number
  bottom?: number
}

export type CaretMetrics = {
  paddingLeft: number
  ghostHeight: number
  emptyTop: number
  lineHeight: number
  paddingRight: number
}

export type CaretBoxInput = {
  editorRect: CaretRect
  editorClientWidth?: number
  editorClientHeight?: number
  editorScrollHeight?: number
  hostRect?: CaretRect | null
  hostClientLeft?: number
  hostClientTop?: number
  hostScrollLeft?: number
  hostScrollTop?: number
  hostClientWidth?: number
  rangeRect?: CaretRect | null
  metrics: CaretMetrics
  isEmpty: boolean
}

export type CaretBox = {
  collapsed: boolean
  left: number
  top: number
  height: number
}

export type CaretSnapshot = {
  editor: HTMLElement
  host: HTMLElement
  focused: boolean
  box: CaretBox
}

export type CaretInputKind = 'composing' | 'ime-commit' | 'edit' | 'none'

export type CaretInputEvent = {
  type?: string
  data?: string | null
  inputType?: string
  isComposing?: boolean
}

/** Snaps a CSS pixel position to the device pixel grid, capped at 4x DPR. */
export function snapDevicePx(value: number, dpr = 1): number {
  const numberValue = Number(value) || 0
  const ratio = Number(dpr)
  const deviceRatio = Number.isFinite(ratio) && ratio > 0 ? Math.min(4, ratio) : 1
  return Number((Math.round(numberValue * deviceRatio) / deviceRatio).toFixed(3))
}

export function computeCaretMetrics(fontSize = 14, lineHeight = fontSize * 1.5): CaretMetrics {
  const size = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 14
  const line = Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : size * 1.5
  const ghostHeight = Math.max(16, Math.min(24, Math.round(size * 1.28)))
  const clampedLine = Math.max(16, Math.min(28, line))
  return {
    paddingLeft: 8,
    ghostHeight,
    emptyTop: 8 + Math.max(0, Math.round((clampedLine - ghostHeight) / 2)),
    lineHeight: clampedLine,
    paddingRight: 0
  }
}

/**
 * Pure collapsed-caret geometry adapted from Prism's `mBox`: positions the caret
 * inside the editor, clips to the scrolling host, and hides it on vertical overflow.
 */
export function computeCaretBox(input: CaretBoxInput): CaretBox {
  const { editorRect, metrics, isEmpty, rangeRect } = input
  const hidden: CaretBox = { collapsed: false, left: 0, top: 0, height: 0 }
  const editorWidth = input.editorClientWidth || editorRect.width || 0
  const editorHeight = input.editorClientHeight || editorRect.height || 0
  const scrollHeight = input.editorScrollHeight || editorHeight
  const editorLeft = editorRect.left
  const editorRight = editorLeft + editorWidth
  const host = input.hostRect
  const hostLeft = host ? host.left + (input.hostClientLeft ?? 0) : editorLeft
  const hostWidth = input.hostClientWidth || host?.width || editorWidth
  const hostRight = host && hostWidth > 4 ? hostLeft + hostWidth : 0
  const clipRight =
    editorRight > 0 && hostRight > 0 ? Math.min(editorRight, hostRight) : editorRight || hostRight
  const clipLeft = host && hostWidth > 4 ? Math.max(editorLeft, hostLeft) : editorLeft

  const source = !isEmpty && rangeRect && (rangeRect.height ?? 0) > 0 ? rangeRect : null
  let left = source ? source.left : editorLeft + metrics.paddingLeft
  let top = source ? source.top : editorRect.top + metrics.emptyTop
  let height = Math.min(metrics.ghostHeight, source?.height ?? metrics.ghostHeight)

  if (scrollHeight > editorHeight + 2) {
    const editorTop = editorRect.top
    const editorBottom = editorRect.top + editorHeight
    if (top < editorTop - 4 || top + height > editorBottom + 6) {
      return hidden
    }
  }
  if (clipRight > clipLeft + 4) {
    left = Math.max(clipLeft, Math.min(left, clipRight - metrics.paddingRight - 2))
  }
  height = Math.max(15, height)
  return { collapsed: true, left, top, height }
}

/** Classifies input/composition events; composition updates never animate the caret. */
export function classifyCaretInput(event: CaretInputEvent | null | undefined): CaretInputKind {
  if (!event) {
    return 'none'
  }
  const inputType = String(event.inputType ?? '')
  const composing =
    event.type === 'compositionupdate' ||
    event.type === 'compositionstart' ||
    (event.type === 'input' &&
      (event.isComposing === true || inputType === 'insertCompositionText'))
  if (composing) {
    return 'composing'
  }
  if (event.type === 'compositionend' && typeof event.data === 'string' && event.data.trim()) {
    return 'ime-commit'
  }
  if (
    event.type === 'input' &&
    ((typeof event.data === 'string' && event.data.length > 0) ||
      /^(?:delete|insert|history)/i.test(inputType))
  ) {
    return 'edit'
  }
  return 'none'
}

export function shouldAnimateCaretInput(kind: CaretInputKind, reducedMotion: boolean): boolean {
  return !reducedMotion && kind === 'edit'
}

export function caretTypingDurationMs(kind: CaretInputKind): number {
  return kind === 'ime-commit' ? 420 : kind === 'edit' ? 220 : 0
}
