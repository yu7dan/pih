import { ipcRenderer } from 'electron'
import type { PreloadApi } from '../../api-types'
import type {
  PiEcosystemCatalog,
  PiEcosystemDiscoverParams,
  PiEcosystemOpenFolderParams,
  PiEcosystemOpenFolderResult
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'

export const piEcosystemApi = {
  discover: (params?: PiEcosystemDiscoverParams): Promise<PiEcosystemCatalog> =>
    ipcRenderer.invoke('piEcosystem:discover', params ?? {}),
  openFolder: (params: PiEcosystemOpenFolderParams): Promise<PiEcosystemOpenFolderResult> =>
    ipcRenderer.invoke('piEcosystem:openFolder', params)
} satisfies PreloadApi['piEcosystem']
