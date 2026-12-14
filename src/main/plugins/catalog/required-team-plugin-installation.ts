import type { PluginMarketplaceInstaller } from './plugin-marketplace-installer'
import type { PluginMarketplaceService } from './plugin-marketplace-service'
import type { PluginService } from '../plugin-service'

export type ApproveRequiredPlugin = (
  pluginKey: string,
  fingerprint: string,
  stillRequired: () => boolean
) => Promise<void>

export async function installRequiredTeamPlugins(
  _marketplace: PluginMarketplaceService,
  _installer: PluginMarketplaceInstaller,
  _plugins: PluginService,
  _refreshStaleCatalogs: () => Promise<void>,
  _approve: ApproveRequiredPlugin
): Promise<string[]> {
  return []
}
