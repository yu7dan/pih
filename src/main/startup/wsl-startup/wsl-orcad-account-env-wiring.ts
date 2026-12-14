import { BrowserWindow } from 'electron'
import type { Store } from '../../persistence/loading-store/store'
import { installWslOrcadAccountEnvDependencies } from '../../wsl/orcad/wsl-orcad-account-env'
import {
  WSL_ORCAD_ACCOUNT_NOT_APPLIED_CHANNEL,
  type WslOrcadAccountNotAppliedEvent
} from '../../../shared/remote-runtime/wsl-hosts/wsl-orcad-account-notice'

export function oncePerDistro(send: (distro: string) => void): (distro: string) => void {
  const sent = new Set<string>()
  return (distro) => {
    const key = distro.trim().toLowerCase()
    if (sent.has(key)) {
      return
    }
    sent.add(key)
    send(distro)
  }
}

function broadcastAccountNotApplied(distro: string): void {
  const event: WslOrcadAccountNotAppliedEvent = { distro }
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) {
      continue
    }
    try {
      window.webContents.send(WSL_ORCAD_ACCOUNT_NOT_APPLIED_CHANNEL, event)
    } catch {}
  }
}

export function installWslOrcadAccountShim(_store: Pick<Store, 'getSettings'>): void {
  installWslOrcadAccountEnvDependencies({
    claudeTerminalEnv: () => ({}),
    prepareCodexHome: async () => null,
    managedAccountSelected: () => false,
    accountNotApplied: oncePerDistro(broadcastAccountNotApplied)
  })
}
