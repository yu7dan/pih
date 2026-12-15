// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: visibility/offscreen pause and reduced-transparency ring
// fallback hooks for the composer context vial; host attribute checks replaced with Pih's.

import { useEffect, useState, type RefObject } from 'react'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useMotionPreferences } from '@/components/ui/motion'

const REDUCED_TRANSPARENCY_QUERY = '(prefers-reduced-transparency: reduce)'
const FORCED_COLORS_QUERY = '(forced-colors: active)'

/** Reduced transparency, reduced effects or forced colors swap the glass vial for the ring fallback. */
export function useContextVialFallback(): boolean {
  const reducedTransparency = useMediaQuery(REDUCED_TRANSPARENCY_QUERY)
  const forcedColors = useMediaQuery(FORCED_COLORS_QUERY)
  const { reduceEffects } = useMotionPreferences()
  return reducedTransparency || forcedColors || reduceEffects
}

/** True only while motion is allowed and the vial's container is visible in the document. */
export function useContextVialMotion(ref: RefObject<HTMLElement | null>): boolean {
  const { reducedMotion } = useMotionPreferences()
  const [onScreen, setOnScreen] = useState(true)
  const [documentVisible, setDocumentVisible] = useState(
    () => typeof document === 'undefined' || !document.hidden
  )

  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }
    const onVisibility = (): void => setDocumentVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    onVisibility()
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver !== 'function') {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) {
          setOnScreen(entry.isIntersecting)
        }
      },
      { threshold: 0.1 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return !reducedMotion && onScreen && documentVisible
}
