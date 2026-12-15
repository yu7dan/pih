import { getAppEnvironment, hasAppEnvironment } from '../app-lifecycle/app-environment'

export function getOrcaCliCommandNameForPlatform(platform: NodeJS.Platform): string {
  if (platform === 'win32') {
    return 'pih.cmd'
  }
  return 'pih'
}

/** The GNOME-conflict `orca-ide` rename is desktop-only: SSH relays and headless Pih servers put plain `pih` on PATH. */
export function skipsLinuxOrcaCliRename(isRemote: boolean | undefined): boolean {
  if (isRemote) {
    return true
  }
  // Only a headless server publishes its own launcher; Windows ones (WSL launches) keep the rename.
  const launcher = hasAppEnvironment() ? getAppEnvironment().getCliLauncherPath?.() : null
  return launcher?.endsWith('/pih') === true || launcher?.endsWith('/orca') === true
}
