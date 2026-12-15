// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'

import {
  canCoalesceStreamFade,
  fadeBucketForAge,
  hasVisibleStreamText,
  isStreamFadeComplete,
  nextStreamFadeDueAt,
  STREAM_FADE_MS,
  STREAM_FADE_STEP_MS,
  STREAM_HIGHLIGHT_NAMES,
  type StreamHighlightBackend,
  type StreamHighlightBucket
} from './stream-fade'
import { createStreamFadeController } from './stream-fade-controller'

type TrackedBucket = StreamHighlightBucket & { ranges: Set<Range> }

function createTrackedBackend(): {
  backend: StreamHighlightBackend
  bucketSize: (name: string) => number
  active: Set<Range>
} {
  const byName = new Map<string, StreamHighlightBucket>()
  const created: TrackedBucket[] = []
  const active = new Set<Range>()
  const backend: StreamHighlightBackend = {
    create: () => {
      const ranges = new Set<Range>()
      const bucket: TrackedBucket = {
        ranges,
        add: (range) => {
          ranges.add(range)
          active.add(range)
        },
        delete: (range) => {
          ranges.delete(range)
          if (!created.some((candidate) => candidate.ranges.has(range))) {
            active.delete(range)
          }
        }
      }
      created.push(bucket)
      return bucket
    },
    get: (name) => byName.get(name),
    set: (name, bucket) => {
      byName.set(name, bucket)
    }
  }
  const bucketSize = (name: string): number => {
    const bucket = created.find((candidate) => byName.get(name) === candidate)
    return bucket?.ranges.size ?? 0
  }
  return { backend, bucketSize, active }
}

describe('stream fade helpers', () => {
  it('maps age to five fade buckets and completes at 300ms', () => {
    expect(fadeBucketForAge(-1)).toBe(0)
    expect(fadeBucketForAge(0)).toBe(0)
    expect(fadeBucketForAge(STREAM_FADE_STEP_MS - 1)).toBe(0)
    expect(fadeBucketForAge(STREAM_FADE_STEP_MS)).toBe(1)
    expect(fadeBucketForAge(STREAM_FADE_MS - 1)).toBe(4)
    expect(isStreamFadeComplete(STREAM_FADE_MS - 1)).toBe(false)
    expect(isStreamFadeComplete(STREAM_FADE_MS)).toBe(true)
    expect(nextStreamFadeDueAt({ at: 100, bucket: 2 })).toBe(100 + 3 * STREAM_FADE_STEP_MS)
  })

  it('ignores whitespace and zero-width characters and coalesces contiguous ranges', () => {
    expect(hasVisibleStreamText('   \u200b\ufeff', 0, 5)).toBe(false)
    expect(hasVisibleStreamText(' a ', 0, 3)).toBe(true)
    const node = document.createTextNode('hello world')
    expect(canCoalesceStreamFade({ node, end: 5, at: 100 }, node, 5, 8, 160)).toBe(true)
    expect(canCoalesceStreamFade({ node, end: 5, at: 100 }, node, 5, 8, 165)).toBe(false)
    expect(canCoalesceStreamFade({ node, end: 4, at: 100 }, node, 5, 8, 120)).toBe(false)
  })

  it('keeps highlight names aligned with the Pih CSS contract', () => {
    expect(STREAM_HIGHLIGHT_NAMES).toEqual([
      'pih-stream-f0',
      'pih-stream-f1',
      'pih-stream-f2',
      'pih-stream-f3',
      'pih-stream-f4'
    ])
  })
})

describe('createStreamFadeController', () => {
  it('steps ranges through the five highlight buckets and removes them at 300ms', () => {
    const { backend, bucketSize, active } = createTrackedBackend()
    const node = document.createTextNode('streamed answer')
    document.body.appendChild(node)
    const frames: ((ts: number) => void)[] = []
    const controller = createStreamFadeController({
      backend,
      now: () => 0,
      requestFrame: (callback) => {
        frames.push(callback)
        return frames.length
      },
      cancelFrame: () => {},
      setTimeout: () => 1,
      clearTimeout: () => {}
    })
    expect(controller.enqueue(node, 0, 8, 0)).toBe(true)
    expect(controller.activeCount()).toBe(1)
    expect(bucketSize('pih-stream-f0')).toBe(1)
    expect(active.size).toBe(1)
    expect(frames.length).toBe(1)

    controller.step(70)
    expect(bucketSize('pih-stream-f0')).toBe(0)
    expect(bucketSize('pih-stream-f1')).toBe(1)
    controller.step(130)
    expect(bucketSize('pih-stream-f2')).toBe(1)
    controller.step(250)
    expect(bucketSize('pih-stream-f4')).toBe(1)
    controller.step(STREAM_FADE_MS)
    expect(controller.activeCount()).toBe(0)
    expect(active.size).toBe(0)
    controller.dispose()
  })

  it('disables enqueue when motion is off or hidden and cleans up on dispose', () => {
    const { backend, active } = createTrackedBackend()
    const node = document.createTextNode('visible text')
    document.body.appendChild(node)
    let enabled = false
    const controller = createStreamFadeController({
      backend,
      isEnabled: () => enabled,
      now: () => 0,
      requestFrame: () => 1,
      cancelFrame: () => {}
    })
    expect(controller.enqueue(node, 0, 7, 0)).toBe(false)
    enabled = true
    expect(controller.enqueue(node, 0, 3, 0)).toBe(true)
    expect(controller.enqueue(node, 3, 4, 0)).toBe(true)
    expect(controller.activeCount()).toBe(1)
    expect(active.size).toBe(1)
    controller.dispose()
    expect(controller.activeCount()).toBe(0)
    expect(active.size).toBe(0)
    controller.dispose()
    expect(controller.enqueue(node, 0, 7, 0)).toBe(false)

    const hiddenController = createStreamFadeController({
      backend,
      now: () => 0,
      requestFrame: () => 1,
      cancelFrame: () => {}
    })
    const originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden')
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    try {
      expect(hiddenController.enqueue(node, 0, 7, 0)).toBe(false)
    } finally {
      if (originalHidden) {
        Object.defineProperty(document, 'hidden', originalHidden)
      } else {
        Reflect.deleteProperty(document, 'hidden')
      }
      hiddenController.dispose()
    }
  })
})
