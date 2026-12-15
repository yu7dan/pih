// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { CmdJQuickAction } from '@/components/cmd-j/quick-actions'
import { mergePiFirstPaletteActions } from './pi-first-palette-actions'

function stubAction(id: string): CmdJQuickAction {
  return {
    id,
    kind: 'action',
    title: id,
    description: '',
    icon: (() => null) as unknown as CmdJQuickAction['icon'],
    verbKeywords: [],
    isAvailable: () => ({ available: true }),
    run: async () => ({ status: 'ok' })
  }
}

describe('Pi-first command palette actions', () => {
  it('leads with New Pi chat, exposes Open terminal explicitly, and drops the old terminal-first action', () => {
    const merged = mergePiFirstPaletteActions([
      stubAction('new-browser-tab'),
      stubAction('new-terminal-tab'),
      stubAction('new-markdown-file')
    ])
    const ids = merged.map((action) => action.id)
    expect(ids[0]).toBe('new-pi-chat')
    expect(ids).toContain('open-terminal')
    expect(ids).toContain('switch-to-terminal')
    expect(ids).not.toContain('new-terminal-tab')
    expect(ids.indexOf('new-pi-chat')).toBeLessThan(ids.indexOf('open-terminal'))
  })
})
