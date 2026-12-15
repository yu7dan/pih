// @vitest-environment happy-dom
import * as React from 'react'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { STREAM_HIGHLIGHT_NAMES } from '@/lib/motion'
import { useNativeChatStreamInk } from './native-chat-stream-ink'

type FakeBucket = {
  ranges: Set<Range>
  add: (range: Range) => void
  delete: (range: Range) => void
}

type HighlightGlobals = {
  restore: () => void
  rangesIn: (name: string) => Range[]
}

/** Minimal `CSS.highlights` + `Highlight` pair so the P2 controller runs its real code path. */
function installHighlights(): HighlightGlobals {
  const buckets = new Map<string, FakeBucket>()
  class FakeHighlight implements FakeBucket {
    ranges = new Set<Range>()
    add(range: Range): void {
      this.ranges.add(range)
    }
    delete(range: Range): void {
      this.ranges.delete(range)
    }
  }
  const registry = {
    get: (name: string) => buckets.get(name),
    set: (name: string, bucket: FakeBucket) => {
      buckets.set(name, bucket)
    }
  }
  const cssDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'CSS')
  const highlightDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'Highlight')
  Object.defineProperty(globalThis, 'CSS', {
    value: { highlights: registry },
    configurable: true,
    writable: true
  })
  Object.defineProperty(globalThis, 'Highlight', {
    value: FakeHighlight,
    configurable: true,
    writable: true
  })
  return {
    restore: () => {
      if (cssDescriptor) {
        Object.defineProperty(globalThis, 'CSS', cssDescriptor)
      } else {
        Reflect.deleteProperty(globalThis, 'CSS')
      }
      if (highlightDescriptor) {
        Object.defineProperty(globalThis, 'Highlight', highlightDescriptor)
      } else {
        Reflect.deleteProperty(globalThis, 'Highlight')
      }
    },
    rangesIn: (name) => {
      const bucket = buckets.get(name)
      return bucket ? [...bucket.ranges] : []
    }
  }
}

function stubFrames(): { flush: (at?: number) => void; restore: () => void } {
  const original = window.requestAnimationFrame
  const originalCancel = window.cancelAnimationFrame
  const queue: FrameRequestCallback[] = []
  const stubRequest: typeof window.requestAnimationFrame = (callback) => {
    queue.push(callback)
    return queue.length
  }
  const stubCancel: typeof window.cancelAnimationFrame = () => undefined
  window.requestAnimationFrame = stubRequest
  window.cancelAnimationFrame = stubCancel
  return {
    flush: (at) => {
      const pending = queue.splice(0)
      for (const callback of pending) {
        callback(at ?? performance.now())
      }
    },
    restore: () => {
      window.requestAnimationFrame = original
      window.cancelAnimationFrame = originalCancel
    }
  }
}

async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

function StreamHarness({ active, text }: { active: boolean; text: string }): React.JSX.Element {
  const ref = React.useRef<HTMLDivElement>(null)
  const ink = useNativeChatStreamInk(ref, { active, resetKey: 'row' })
  return (
    <div ref={ref} data-engaged={ink.engaged ? 'true' : 'false'}>
      {text}
    </div>
  )
}

afterEach(() => {
  cleanup()
  document.documentElement.removeAttribute('data-motion-tier')
})

describe('useNativeChatStreamInk', () => {
  it('fades only text appended while streaming and clears every range when it ends', async () => {
    const highlights = installHighlights()
    const frames = stubFrames()
    try {
      const view = render(<StreamHarness active text="Already drawn" />)
      await settle()
      frames.flush()
      expect(view.container.querySelector('[data-engaged]')?.getAttribute('data-engaged')).toBe(
        'true'
      )
      // Text already present at stream start never lights up a highlight bucket.
      expect(STREAM_HIGHLIGHT_NAMES.some((name) => highlights.rangesIn(name).length > 0)).toBe(
        false
      )

      view.rerender(<StreamHarness active text="Already drawn and appended" />)
      await settle()
      frames.flush()
      const pending = highlights.rangesIn(STREAM_HIGHLIGHT_NAMES[0])
      expect(pending).toHaveLength(1)
      expect(pending[0]?.toString()).toBe(' and appended')

      view.rerender(<StreamHarness active={false} text="Already drawn and appended" />)
      await settle()
      expect(STREAM_HIGHLIGHT_NAMES.some((name) => highlights.rangesIn(name).length > 0)).toBe(
        false
      )
    } finally {
      frames.restore()
      highlights.restore()
    }
  })

  it('never engages under reduced motion or motion tier off', async () => {
    const highlights = installHighlights()
    try {
      document.documentElement.setAttribute('data-motion-tier', 'off')
      const view = render(<StreamHarness active text="Streaming" />)
      await settle()
      expect(view.container.querySelector('[data-engaged]')?.getAttribute('data-engaged')).toBe(
        'false'
      )
      view.rerender(<StreamHarness active text="Streaming more" />)
      await settle()
      expect(STREAM_HIGHLIGHT_NAMES.some((name) => highlights.rangesIn(name).length > 0)).toBe(
        false
      )
    } finally {
      highlights.restore()
    }
  })
})
