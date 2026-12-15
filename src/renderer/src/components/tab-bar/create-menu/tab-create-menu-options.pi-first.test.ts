import { describe, expect, it } from 'vitest'
import { buildTabCreateMenuOptions } from './tab-create-menu-options'

describe('Pi-first tab create menu ordering', () => {
  it('leads with New Pi chat and keeps the real terminal reachable but last', () => {
    const options = buildTabCreateMenuOptions({
      hasNewBrowser: true,
      hasNewMarkdown: true,
      hasOpenMarkdown: true,
      hasSimulator: true,
      simulatorIsGoTo: false,
      terminalOnly: false
    })
    const ids = options.map((option) => option.id)
    expect(ids[0]).toBe('new-pi-chat')
    expect(ids.at(-1)).toBe('new-terminal')
    expect(ids.indexOf('new-pi-chat')).toBeLessThan(ids.indexOf('new-browser'))
    expect(options.find((option) => option.id === 'new-terminal')?.label).toBe('Open terminal')
  })

  it('still offers the real terminal when only terminal creation exists', () => {
    const terminalOnlyOptions = buildTabCreateMenuOptions({
      hasNewBrowser: false,
      hasNewMarkdown: false,
      hasOpenMarkdown: false,
      hasSimulator: false,
      simulatorIsGoTo: false,
      terminalOnly: false
    })
    expect(terminalOnlyOptions.map((option) => option.id)).toEqual(['new-pi-chat', 'new-terminal'])
  })
})
