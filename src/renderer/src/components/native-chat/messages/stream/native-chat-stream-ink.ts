// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: adapted stream-choreography.js appended-text ink fade into a React hook over Pih's P2 stream fade controller; host selectors dropped, coalesced text-node diffing.

import * as React from 'react'

import { createStreamFadeController, readPrefersReducedMotion } from '@/lib/motion'
import { useMotionPreferences } from '@/components/ui/motion'

/** Longest slice of a brand-new text node that fades; a whole re-parsed block never animates. */
const MAX_NEW_NODE_CHARS = 600

/** Mirrors the P2 controller's backend probe: `CSS.highlights` + `Highlight` must both exist. */
export function supportsStreamInk(): boolean {
  const css: unknown = Reflect.get(globalThis, 'CSS')
  const registry = typeof css === 'object' && css !== null ? Reflect.get(css, 'highlights') : null
  const HighlightCtor: unknown = Reflect.get(globalThis, 'Highlight')
  return (
    typeof registry === 'object' &&
    registry !== null &&
    typeof Reflect.get(registry, 'get') === 'function' &&
    typeof Reflect.get(registry, 'set') === 'function' &&
    typeof HighlightCtor === 'function'
  )
}

function isTextNode(node: Node): node is Text {
  return node.nodeType === 3
}

function textNodesIn(root: Node): Text[] {
  const doc = root.ownerDocument
  if (!doc || typeof doc.createTreeWalker !== 'function') {
    return []
  }
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (isTextNode(node)) {
      nodes.push(node)
    }
  }
  return nodes
}

export type NativeChatStreamInkOptions = {
  /** The row's text is still arriving (streaming reply or live thinking block). */
  active: boolean
  /** Row identity; a new key drops ranges left over from another reply. */
  resetKey?: string | number | null
}

export type NativeChatStreamInk = {
  /** True while the P2 highlight ink fade owns new-text fading for this host. */
  engaged: boolean
}

/**
 * Progressive `CSS.highlights` ink fade for streaming chat text: only text appended after the
 * hook engaged fades, coalesced to one pass per animation frame, and disabling (stream end,
 * reduced motion, `data-motion-tier="off"`, hidden tab) clears every range so the final text
 * is plain. Returns `engaged: false` when the engine cannot run, letting callers keep their
 * own fallback fade.
 */
export function useNativeChatStreamInk(
  host: React.RefObject<HTMLElement | null>,
  { active, resetKey }: NativeChatStreamInkOptions
): NativeChatStreamInk {
  const { motionTier, reducedMotion } = useMotionPreferences()
  const engaged = active && !reducedMotion && motionTier !== 'off' && supportsStreamInk()

  React.useEffect(() => {
    const root = host.current
    if (!engaged || !root) {
      return
    }
    const controller = createStreamFadeController({
      document: root.ownerDocument,
      isEnabled: () => !readPrefersReducedMotion()
    })
    const known = new WeakMap<Text, number>()
    for (const node of textNodesIn(root)) {
      known.set(node, node.data.length)
    }
    const pending = new Set<Text>()
    let frameId = 0
    const flush = (): void => {
      frameId = 0
      for (const node of pending) {
        if (!node.isConnected) {
          known.delete(node)
          continue
        }
        const length = node.data.length
        const previous = known.get(node)
        known.set(node, length)
        if (previous === undefined) {
          if (length > 0) {
            controller.enqueue(node, Math.max(0, length - MAX_NEW_NODE_CHARS), length)
          }
          continue
        }
        if (length > previous) {
          controller.enqueue(node, Math.max(previous, length - MAX_NEW_NODE_CHARS), length)
        }
      }
      pending.clear()
    }
    const mark = (node: Text): void => {
      pending.add(node)
      if (!frameId) {
        frameId = requestAnimationFrame(flush)
      }
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'characterData') {
          if (isTextNode(record.target)) {
            mark(record.target)
          }
          continue
        }
        for (const node of record.addedNodes) {
          if (isTextNode(node)) {
            mark(node)
            continue
          }
          for (const text of textNodesIn(node)) {
            mark(text)
          }
        }
      }
    })
    observer.observe(root, { characterData: true, childList: true, subtree: true })
    return () => {
      observer.disconnect()
      if (frameId) {
        cancelAnimationFrame(frameId)
      }
      pending.clear()
      controller.dispose()
    }
  }, [engaged, resetKey, host])

  return { engaged }
}
