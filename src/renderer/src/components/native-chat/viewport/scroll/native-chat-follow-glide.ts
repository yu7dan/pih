import { useEffect, useMemo, type RefObject } from 'react'
import { readDocumentMotionTier, readPrefersReducedMotion } from '@/lib/motion'
import type { ScrollGeometry } from './native-chat-autoscroll'

/** Long enough to read as a glide, short enough that a fast reply never lags its own text. */
const GLIDE_MS = 200
// A soft start: the first frame after a jump moves only a few pixels.
const GLIDE_EASING = 'cubic-bezier(0.25, 0.1, 0.25, 1)'
/** Larger jumps (a tall block opened, a catch-up) land at once rather than sliding a page. */
const GLIDE_MAX_SHARE_OF_VIEWPORT = 0.4

export type NativeChatFollowGlide = {
  /** Every transcript scroll: a following view that moved down because its content grew slides
   *  the drawn content into place instead of snapping by the new line's height. */
  observe: (geometry: ScrollGeometry, following: boolean) => void
}

function drawnOffset(element: HTMLElement): number {
  const transform = getComputedStyle(element).transform
  return !transform || transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42
}

function motionAllowed(): boolean {
  return !readPrefersReducedMotion() && readDocumentMotionTier() !== 'off'
}

/**
 * The scroll itself still pins to the end at once, so every follow rule keeps reading real scroll
 * positions, whichever writer moved it (the end pin, the virtualizer's own size adjustments). Only
 * the drawn content is offset by the jump and eased back to rest; a jump during a glide continues
 * from where the content is drawn. Reduced motion skips it.
 */
export function useNativeChatFollowGlide(
  contentRef: RefObject<HTMLElement | null>,
  scrollRef: RefObject<HTMLElement | null>,
  transcriptKey: unknown
): NativeChatFollowGlide {
  const glide = useMemo(() => {
    let base: ScrollGeometry | null = null
    let animation: Animation | null = null
    let clipped: { frame: HTMLElement; overflowY: string } | null = null
    // A transform counts toward scrollable overflow: content drawn lower would grow the scroll
    // extent, the end pin would follow it down, and the glide would feed itself. Clipping the
    // padded frame vertically for the glide keeps the extent the real layout's.
    const clipFrame = (content: HTMLElement): void => {
      const frame = content.parentElement
      if (!frame || clipped?.frame === frame) {
        return
      }
      unclip()
      clipped = { frame, overflowY: frame.style.overflowY }
      frame.style.overflowY = 'clip'
    }
    const unclip = (): void => {
      if (clipped) {
        clipped.frame.style.overflowY = clipped.overflowY
        clipped = null
      }
    }
    const cancel = (): void => {
      animation?.cancel()
      animation = null
      unclip()
    }
    const absorb = (delta: number, limit: number): void => {
      const content = contentRef.current
      if (!content || typeof content.animate !== 'function' || !motionAllowed()) {
        return
      }
      const from = Math.min(limit, (animation ? drawnOffset(content) : 0) + delta)
      animation?.cancel()
      animation = null
      if (from <= 0.5) {
        unclip()
        return
      }
      clipFrame(content)
      const running = content.animate(
        [{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }],
        { duration: GLIDE_MS, easing: GLIDE_EASING }
      )
      animation = running
      running.onfinish = () => {
        if (animation === running) {
          animation = null
          unclip()
        }
      }
    }
    return {
      reset: () => {
        base = null
        cancel()
      },
      observe: (geometry: ScrollGeometry, following: boolean): void => {
        const previous = base
        base = geometry
        if (!following) {
          // A reader who scrolled away reads real positions, not a sliding frame.
          cancel()
          return
        }
        if (!previous) {
          return
        }
        const delta = geometry.scrollTop - previous.scrollTop
        const grew = geometry.scrollHeight > previous.scrollHeight
        const limit =
          (scrollRef.current?.clientHeight ?? geometry.clientHeight) * GLIDE_MAX_SHARE_OF_VIEWPORT
        if (grew && delta > 0 && delta <= limit) {
          absorb(delta, limit)
        } else if (delta !== 0) {
          cancel()
        }
      }
    }
  }, [contentRef, scrollRef])
  // A different transcript starts from its own positions.
  useEffect(() => {
    glide.reset()
    return glide.reset
  }, [glide, transcriptKey])
  return glide
}
