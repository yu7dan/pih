// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { SMOOTH_CARET_CLASS, SMOOTH_CARET_HOST_ATTRIBUTE } from './smooth-caret-geometry'
import { STREAM_HIGHLIGHT_NAMES } from './stream-fade'

const css = readFileSync(
  fileURLToPath(new URL('../../assets/text-shimmer.css', import.meta.url)),
  'utf8'
)

describe('Pih motion CSS contract', () => {
  it('keeps stream highlight names aligned with the exported controller contract', () => {
    for (const name of STREAM_HIGHLIGHT_NAMES) {
      expect(css).toContain(`::highlight(${name})`)
    }
    expect(css).toContain(SMOOTH_CARET_CLASS)
    expect(css).toContain(SMOOTH_CARET_HOST_ATTRIBUTE)
    expect(css).toContain('Ported from Obsidian Prism')
  })

  it('ships reduced-motion fallbacks for every animated Pih motion rule', () => {
    const reducedIndex = css.indexOf('@media (prefers-reduced-motion: reduce)')
    expect(reducedIndex).toBeGreaterThan(-1)
    const reducedBlock = css.slice(reducedIndex)
    expect(reducedBlock).toContain('.pih-smooth-caret')
    expect(reducedBlock).toContain('::highlight(pih-stream-f0)')
    expect(reducedBlock).toContain('animation: none')
  })
})
