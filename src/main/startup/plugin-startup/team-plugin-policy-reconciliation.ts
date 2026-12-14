import type { PluginService } from '../../plugins/plugin-service'
import type { Store } from '../../persistence/loading-store/store'
import type { PluginMarketplaceServicesPair } from './lazy-plugin-marketplace-services'

export function watchTeamPluginPolicy(
  _plugins: PluginService,
  _getMarketplaceServices: () => Promise<PluginMarketplaceServicesPair>,
  _scheduleDelayMs: number,
  _store: Store
): () => void {
  return () => {}
}
