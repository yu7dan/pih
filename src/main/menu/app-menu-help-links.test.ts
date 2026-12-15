import { beforeEach, describe, expect, it, vi } from 'vitest'

const shell = vi.hoisted(() => ({ openExternal: vi.fn(() => Promise.resolve()) }))
vi.mock('electron', () => ({ shell }))
vi.mock('../i18n/main-i18n', () => ({
  translateMain: (_key: string, fallback: string) => fallback
}))

import { createAppMenuHelpLinkItems } from './app-menu-help-links'
import { PI_DOCS_URL, PIH_RELEASES_URL, PIH_SOURCE_URL } from '../../shared/legal/pih-legal'

type MenuItem = Electron.MenuItemConstructorOptions

const findItem = (items: MenuItem[], label: string): MenuItem => {
  const item = items.find((entry) => entry.label === label)
  if (!item) {
    throw new Error(`Missing menu item: ${label}`)
  }
  return item
}

const clickItem = (item: MenuItem): void => {
  if (typeof item.click !== 'function') {
    throw new Error(`Menu item has no click handler: ${String(item.label)}`)
  }
  Reflect.apply(item.click, undefined, [])
}

describe('app menu Help links', () => {
  beforeEach(() => shell.openExternal.mockClear())

  it('links Pi docs, Pih GitHub/releases, and About/Legal', () => {
    const onOpenAbout = vi.fn()
    const onOpenSettings = vi.fn()
    const items = createAppMenuHelpLinkItems({ onOpenAbout, onOpenSettings })

    clickItem(findItem(items, 'Pi Documentation'))
    clickItem(findItem(items, 'Pih on GitHub'))
    clickItem(findItem(items, 'Pih Releases'))
    expect(shell.openExternal.mock.calls).toEqual([
      [PI_DOCS_URL],
      [PIH_SOURCE_URL],
      [PIH_RELEASES_URL]
    ])

    clickItem(findItem(items, 'About & Legal...'))
    expect(onOpenAbout).toHaveBeenCalledOnce()
    expect(onOpenSettings).not.toHaveBeenCalled()
  })

  it('falls back to opening Settings when no About callback is wired', () => {
    const onOpenSettings = vi.fn()
    const items = createAppMenuHelpLinkItems({ onOpenSettings })
    clickItem(findItem(items, 'About & Legal...'))
    expect(onOpenSettings).toHaveBeenCalledOnce()
  })
})
