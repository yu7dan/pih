import type {
  PiEcosystemCatalog,
  PiEcosystemDiscoverParams,
  PiEcosystemOpenFolderParams,
  PiEcosystemOpenFolderResult
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'

export type PiEcosystemApi = {
  discover: (params?: PiEcosystemDiscoverParams) => Promise<PiEcosystemCatalog>
  openFolder: (params: PiEcosystemOpenFolderParams) => Promise<PiEcosystemOpenFolderResult>
}
