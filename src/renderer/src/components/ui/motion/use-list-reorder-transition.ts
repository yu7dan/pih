import * as React from 'react'
import { flushSync } from 'react-dom'

import { readMotionTier } from '@/lib/motion/environment'

type ViewTransitionContainer = HTMLElement & {
  startViewTransition?: Document['startViewTransition']
}

type ActiveReorderTransition = {
  transition: ViewTransition
  tagged: HTMLElement[]
}

const activeReorders = new WeakMap<HTMLElement, ActiveReorderTransition>()

function clearTaggedNames(tagged: HTMLElement[]): void {
  for (const el of tagged) {
    el.style.viewTransitionName = ''
  }
}

type StartListReorderOptions = {
  /** Attribute identifying each reorderable row. */
  itemKeyAttr?: string
  /** View Transition type used by the scoped CSS in main.css. */
  transitionType?: string
}

/**
 * Animates a drag/keyboard list reorder inside an element-scoped View Transition.
 * Rows keep their `itemKeyAttr` names across the update so they glide to their new slots.
 * No-op (immediate update) under reduced motion, hidden documents, unsupported engines,
 * or offscreen containers.
 */
export function startListReorderTransition(
  container: HTMLElement | null | undefined,
  update: () => void,
  {
    itemKeyAttr = 'data-list-fold-key',
    transitionType = 'list-reorder'
  }: StartListReorderOptions = {}
): void {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: container is an HTMLElement and the optional startViewTransition method is feature-detected below.
  const viewport = container as ViewTransitionContainer | null | undefined
  if (
    !viewport?.startViewTransition ||
    viewport.ownerDocument.hidden ||
    readMotionTier() === 'off' ||
    viewport.closest('[data-animation-offscreen], [data-row-offscreen]')
  ) {
    update()
    return
  }

  viewport.dataset.listReorderViewport = ''
  const previous = activeReorders.get(viewport)
  if (previous) {
    clearTaggedNames(previous.tagged)
    previous.transition.skipTransition()
    activeReorders.delete(viewport)
  }

  const keyToName = new Map<string, string>()
  const tagged: HTMLElement[] = []
  let seq = 0
  const itemSelector = `[${itemKeyAttr}]`

  const tagVisibleItems = (): void => {
    const used = new Set<string>()
    for (const el of viewport.querySelectorAll<HTMLElement>(itemSelector)) {
      const key = el.getAttribute(itemKeyAttr)
      if (!key || used.has(key)) {
        continue
      }
      used.add(key)
      let name = keyToName.get(key)
      if (!name) {
        name = `lr-${seq++}`
        keyToName.set(key, name)
      }
      el.style.viewTransitionName = name
      tagged.push(el)
    }
  }

  tagVisibleItems()

  let transition: ViewTransition
  try {
    transition = viewport.startViewTransition({
      types: [transitionType],
      update: () => {
        flushSync(update)
        const used = new Set<string>()
        for (const el of viewport.querySelectorAll<HTMLElement>(itemSelector)) {
          const key = el.getAttribute(itemKeyAttr)
          if (!key || used.has(key)) {
            continue
          }
          const name = keyToName.get(key)
          if (name) {
            used.add(key)
            el.style.viewTransitionName = name
            tagged.push(el)
          }
        }
      }
    })
  } catch {
    clearTaggedNames(tagged)
    update()
    return
  }

  const state: ActiveReorderTransition = { transition, tagged }
  activeReorders.set(viewport, state)

  void transition.ready.catch((error: unknown) => {
    if (error instanceof DOMException && ['AbortError', 'InvalidStateError'].includes(error.name)) {
      return
    }
    throw error
  })
  void transition.finished.finally(() => {
    clearTaggedNames(tagged)
    if (activeReorders.get(viewport) === state) {
      activeReorders.delete(viewport)
    }
  })
}

/** Hook form: bind a list container ref, then run updates through the returned scheduler. */
export function useListReorderTransition(
  containerRef: React.RefObject<HTMLElement | null>,
  options?: StartListReorderOptions
): (update: () => void) => void {
  return React.useCallback(
    (update: () => void) => {
      startListReorderTransition(containerRef.current, update, options)
    },
    [containerRef, options]
  )
}

export type { StartListReorderOptions }
