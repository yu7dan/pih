// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'

import {
  caretTypingDurationMs,
  classifyCaretInput,
  computeCaretBox,
  computeCaretMetrics,
  shouldAnimateCaretInput,
  snapDevicePx,
  SMOOTH_CARET_ATTRIBUTE,
  SMOOTH_CARET_CLASS,
  SMOOTH_CARET_HOST_ATTRIBUTE,
  SMOOTH_CARET_VISIBLE_ATTRIBUTE
} from './smooth-caret-geometry'
import { createSmoothCaretController, type CaretSnapshot } from './smooth-caret'

describe('smooth caret helpers', () => {
  it('snaps positions to device pixels with a capped DPR', () => {
    expect(snapDevicePx(10.24, 1)).toBe(10)
    expect(snapDevicePx(10.26, 2)).toBe(10.5)
    expect(snapDevicePx(-1.26, 2)).toBe(-1.5)
    expect(snapDevicePx(10.3, 0)).toBe(10)
    expect(snapDevicePx(10.3, 8)).toBe(10.25)
    expect(snapDevicePx(Number.NaN, 2)).toBe(0)
  })

  it('derives caret metrics and clamps the box to the host editor', () => {
    expect(computeCaretMetrics(14, 21)).toEqual({
      paddingLeft: 8,
      ghostHeight: 18,
      emptyTop: 10,
      lineHeight: 21,
      paddingRight: 0
    })
    const metrics = computeCaretMetrics(14, 21)
    const editorRect = { left: 100, top: 200, width: 300, height: 80 }
    const empty = computeCaretBox({
      editorRect,
      editorClientWidth: 300,
      editorClientHeight: 80,
      editorScrollHeight: 80,
      hostRect: editorRect,
      hostClientWidth: 300,
      metrics,
      isEmpty: true
    })
    expect(empty).toEqual({ collapsed: true, left: 108, top: 210, height: 18 })

    const clamped = computeCaretBox({
      editorRect,
      editorClientWidth: 300,
      editorClientHeight: 80,
      editorScrollHeight: 80,
      hostRect: { left: 120, top: 200, width: 200, height: 80 },
      hostClientWidth: 200,
      rangeRect: { left: 50, top: 230, height: 16 },
      metrics,
      isEmpty: false
    })
    expect(clamped.left).toBe(120)
    expect(clamped.height).toBe(16)

    const overflow = computeCaretBox({
      editorRect,
      editorClientWidth: 300,
      editorClientHeight: 80,
      editorScrollHeight: 300,
      hostRect: editorRect,
      hostClientWidth: 300,
      rangeRect: { left: 110, top: 400, height: 16 },
      metrics,
      isEmpty: false
    })
    expect(overflow.collapsed).toBe(false)
  })

  it('classifies IME/composition input before edit deltas', () => {
    expect(classifyCaretInput(null)).toBe('none')
    expect(classifyCaretInput({ type: 'compositionupdate', data: 'a' })).toBe('composing')
    expect(classifyCaretInput({ type: 'compositionstart' })).toBe('composing')
    expect(
      classifyCaretInput({ type: 'input', isComposing: true, data: 'a', inputType: 'insertText' })
    ).toBe('composing')
    expect(
      classifyCaretInput({ type: 'input', inputType: 'insertCompositionText', data: 'a' })
    ).toBe('composing')
    expect(classifyCaretInput({ type: 'compositionend', data: '你好' })).toBe('ime-commit')
    expect(classifyCaretInput({ type: 'compositionend', data: '' })).toBe('none')
    expect(classifyCaretInput({ type: 'input', data: 'a' })).toBe('edit')
    expect(classifyCaretInput({ type: 'input', inputType: 'deleteContentBackward' })).toBe('edit')
    expect(classifyCaretInput({ type: 'keydown' })).toBe('none')
    expect(shouldAnimateCaretInput('edit', false)).toBe(true)
    expect(shouldAnimateCaretInput('edit', true)).toBe(false)
    expect(shouldAnimateCaretInput('ime-commit', false)).toBe(false)
    expect(caretTypingDurationMs('ime-commit')).toBe(420)
    expect(caretTypingDurationMs('edit')).toBe(220)
  })
})

describe('createSmoothCaretController', () => {
  function setup(): { host: HTMLDivElement; editor: HTMLDivElement } {
    const host = document.createElement('div')
    const editor = document.createElement('div')
    editor.setAttribute('contenteditable', 'true')
    host.appendChild(editor)
    document.body.appendChild(host)
    return { host, editor }
  }

  it('applies caret geometry in the mutate phase and cleans every overlay on dispose', () => {
    const { host, editor } = setup()
    const frames: (() => void)[] = []
    const controller = createSmoothCaretController({
      bindSelection: false,
      isReducedMotion: () => false,
      requestFrame: (callback) => {
        frames.push(callback)
        return frames.length
      },
      cancelFrame: () => {}
    })
    const snapshot: CaretSnapshot[] = [
      {
        editor,
        host,
        focused: true,
        box: { collapsed: true, left: 124, top: 236, height: 18 }
      }
    ]
    controller.applyMutations(snapshot, false)
    const caret = host.querySelector<HTMLElement>(`.${SMOOTH_CARET_CLASS}`)
    expect(caret).not.toBeNull()
    expect(caret?.getAttribute(SMOOTH_CARET_VISIBLE_ATTRIBUTE)).toBe('1')
    expect(editor.getAttribute(SMOOTH_CARET_ATTRIBUTE)).toBe('1')
    expect(host.getAttribute(SMOOTH_CARET_HOST_ATTRIBUTE)).toBe('1')
    expect(caret?.style.transform).toMatch(/^translate3d\(/)
    frames.forEach((frame) => frame())
    expect(caret?.style.transition).toBe('')

    controller.dispose()
    expect(host.querySelector(`.${SMOOTH_CARET_CLASS}`)).toBeNull()
    expect(editor.hasAttribute(SMOOTH_CARET_ATTRIBUTE)).toBe(false)
    expect(host.hasAttribute(SMOOTH_CARET_HOST_ATTRIBUTE)).toBe(false)
  })

  it('never renders an overlay under reduced motion or during IME composition', () => {
    const { host, editor } = setup()
    const reduced = createSmoothCaretController({
      bindSelection: false,
      isReducedMotion: () => true
    })
    expect(reduced.measureSnapshot().length).toBe(0)
    reduced.applyMutations([
      {
        editor,
        host,
        focused: true,
        box: { collapsed: true, left: 0, top: 0, height: 18 }
      }
    ])
    expect(host.querySelector(`.${SMOOTH_CARET_CLASS}`)).toBeNull()
    reduced.dispose()

    const controller = createSmoothCaretController({
      bindSelection: false,
      isReducedMotion: () => false,
      requestFrame: () => 1,
      cancelFrame: () => {}
    })
    controller.applyMutations([
      {
        editor,
        host,
        focused: true,
        box: { collapsed: true, left: 0, top: 0, height: 18 }
      }
    ])
    expect(host.querySelector(`.${SMOOTH_CARET_CLASS}`)).not.toBeNull()
    expect(controller.notifyInput({ type: 'compositionupdate' })).toBe('composing')
    expect(controller.isComposing()).toBe(true)
    expect(host.querySelector(`.${SMOOTH_CARET_CLASS}`)).toBeNull()
    expect(controller.notifyInput({ type: 'compositionend', data: '你好' })).toBe('ime-commit')
    expect(controller.isComposing()).toBe(false)
    controller.dispose()
  })
})
