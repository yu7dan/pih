import { shell } from 'electron'
import { PI_DOCS_URL, PIH_RELEASES_URL, PIH_SOURCE_URL } from '../../shared/legal/pih-legal'
import { translateMain } from '../i18n/main-i18n'

function openExternal(url: string): void {
  void shell.openExternal(url).catch((error: unknown) => {
    console.warn('[app-menu] Could not open link', error)
  })
}

export function createAppMenuHelpLinkItems(options: {
  onOpenAbout?: () => void
  onOpenSettings: () => void
}): Electron.MenuItemConstructorOptions[] {
  return [
    {
      label: translateMain('menu.piDocs', 'Pi Documentation'),
      click: () => openExternal(PI_DOCS_URL)
    },
    {
      label: translateMain('menu.pihGitHub', 'Pih on GitHub'),
      click: () => openExternal(PIH_SOURCE_URL)
    },
    {
      label: translateMain('menu.pihReleases', 'Pih Releases'),
      click: () => openExternal(PIH_RELEASES_URL)
    },
    { type: 'separator' },
    {
      label: translateMain('menu.aboutLegal', 'About & Legal...'),
      click: () => (options.onOpenAbout ? options.onOpenAbout() : options.onOpenSettings())
    },
    { type: 'separator' }
  ]
}
