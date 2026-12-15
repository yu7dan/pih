// Pih-native visibility/reduced-motion gate shared by optical surfaces.

import { useEffect, useState, type RefObject } from 'react'
import { useMotionPreferences } from '@/components/ui/motion'

/** True only while motion is allowed and the element is visible in the document. */
export function useOpticalMotion(ref: RefObject<HTMLElement | null>): boolean {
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
