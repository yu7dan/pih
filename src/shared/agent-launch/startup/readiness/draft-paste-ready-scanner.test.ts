import { describe, expect, it } from 'vitest'
import { createDraftPasteReadyScanner } from './draft-paste-ready-scanner'
import { createDraftPasteReadyScannerGroup } from './draft-paste-ready-scanner-group'

describe('DraftPasteReadyScanner Pi signals', () => {
  it('fires the cursor marker only while bracketed paste mode holds and rejoins split anchors', () => {
    const scanner = createDraftPasteReadyScanner('render-cursor-after-bracketed-paste')
    expect(scanner.observe('\x1b[?25h').ready).toBe(false)
    expect(scanner.observe('\x1b[?2004h').armQuietTimer).toBe(false)
    expect(scanner.observe('\x1b[?2').ready).toBe(false)
    expect(scanner.observe('5h').ready).toBe(true)
    expect(scanner.observe('\x1b[?2004l').ready).toBe(false)
    expect(scanner.observe('\x1b[?25h').ready).toBe(false)
  })

  it('arms the quiet window at a split bracketed-paste anchor and shares it through a group', () => {
    const scanner = createDraftPasteReadyScanner('render-quiet-after-bracketed-paste')
    expect(scanner.observe('\x1b[?20').armQuietTimer).toBe(false)
    expect(scanner.observe('04h').armQuietTimer).toBe(true)

    const group = createDraftPasteReadyScannerGroup(['render-cursor-after-bracketed-paste'])
    group.observe('\x1b[?2004h\x1b[?25h')
    expect(group.hasSeen('render-cursor-after-bracketed-paste')).toBe(true)
  })
})
