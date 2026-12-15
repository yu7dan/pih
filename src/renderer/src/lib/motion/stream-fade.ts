// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: stream-choreography.js (stepHighlightFade, enqueueFadeRange, HIGHLIGHT_NAMES)

export const STREAM_FADE_MS = 300
export const STREAM_FADE_STEP_MS = 60
export const STREAM_FADE_STEPS = 5
export const MAX_STREAM_FADE_RANGES = 48

export const STREAM_HIGHLIGHT_NAMES = [
  'pih-stream-f0',
  'pih-stream-f1',
  'pih-stream-f2',
  'pih-stream-f3',
  'pih-stream-f4'
] as const

export type StreamHighlightBucket = {
  add: (range: Range) => void
  delete: (range: Range) => void
}

export type StreamHighlightBackend = {
  create: () => StreamHighlightBucket
  get: (name: string) => StreamHighlightBucket | undefined
  set: (name: string, bucket: StreamHighlightBucket) => void
}

export type StreamFadeItem = {
  node: Text
  start: number
  end: number
  range: Range
  bucket: number
  at: number
}

export type StreamFadeOptions = {
  document?: Document | null
  /** Gates fade motion (tiers/reduced-motion); disabled fades immediately. */
  isEnabled?: () => boolean
  now?: () => number
  requestFrame?: (callback: (timestamp: number) => void) => number
  cancelFrame?: (id: number) => void
  setTimeout?: (callback: () => void, ms: number) => number
  clearTimeout?: (id: number) => void
  backend?: StreamHighlightBackend | null
}

export function fadeBucketForAge(ageMs: number): number {
  if (!Number.isFinite(ageMs) || ageMs <= 0) {
    return 0
  }
  return Math.min(STREAM_FADE_STEPS - 1, Math.floor(ageMs / STREAM_FADE_STEP_MS))
}

export function isStreamFadeComplete(ageMs: number): boolean {
  return Number.isFinite(ageMs) && ageMs >= STREAM_FADE_MS
}

export function nextStreamFadeDueAt(item: Pick<StreamFadeItem, 'bucket' | 'at'>): number {
  return item.at + (item.bucket + 1) * STREAM_FADE_STEP_MS
}

/** Ignores whitespace and zero-width markers so empty ranges never light up. */
export function hasVisibleStreamText(raw: string, start: number, end: number): boolean {
  const from = Math.max(0, start)
  const to = Math.min(raw.length, end)
  for (let index = from; index < to; index += 1) {
    const code = raw.charCodeAt(index)
    if (code > 32 && code !== 160 && code !== 8203 && code !== 65279) {
      return true
    }
  }
  return false
}

export function canCoalesceStreamFade(
  previous: Pick<StreamFadeItem, 'node' | 'end' | 'at'> | undefined,
  node: Text,
  start: number,
  end: number,
  now: number
): boolean {
  return Boolean(
    previous &&
    previous.node === node &&
    previous.end === start &&
    end > start &&
    now - previous.at <= 64
  )
}
