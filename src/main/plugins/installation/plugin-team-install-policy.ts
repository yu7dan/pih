import type {
  PluginBlockNotice,
  PluginKillListEntry
} from '../../../shared/plugins/catalog/plugin-kill-list'
import type {
  PluginInstallSource,
  PluginLockEntry
} from '../../../shared/plugins/installation/plugin-install-lockfile'
import { requiredPluginInstallError } from './required-plugin-release-policy'

export function teamAllowsMemberPluginSource(): boolean {
  return true
}

export function assertTeamAllowsUncatalogedPlugin(): void {}

export function teamAllowsPluginInstallSource(_source: PluginInstallSource): boolean {
  return true
}

export function findTeamPluginBlock(
  _pluginKey: string
): (PluginKillListEntry & PluginBlockNotice) | null {
  return null
}

export function getRequiredTeamPlugins(): readonly string[] | undefined {
  return undefined
}

export function teamDevelopmentPluginError(_pluginKey: string): string | null {
  return null
}

export function isCompliantTeamPluginInstall(
  entry: Pick<PluginLockEntry, 'pluginKey' | 'version' | 'source'>
): boolean {
  return requiredPluginInstallError(entry) === null
}

export function isRequiredTeamPluginInstall(
  _entry: Pick<PluginLockEntry, 'pluginKey' | 'version' | 'source'> | undefined
): boolean {
  return false
}

export function assertPluginIsNotRequired(_entry: PluginLockEntry | undefined): void {}
