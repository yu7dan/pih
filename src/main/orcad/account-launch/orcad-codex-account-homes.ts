import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import type { GetSelectedCodexHomePath } from '../../ipc/pty/host-env/types'
import type { BackendServiceCleanup } from '../../backend/service-composition'

export function orcadCodexAccountHomes(
  _getSettings: () => GlobalSettings,
  _registerCleanup: (cleanup: BackendServiceCleanup) => void
) {
  const selectLaunchHome: GetSelectedCodexHomePath = async () => null
  return {
    selectLaunchHome,
    readLaunchHome: (_launchEnv?: NodeJS.ProcessEnv): string | null => null,
    listSessionHomes: (): readonly string[] => []
  }
}
