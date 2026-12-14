import type { PluginSources } from '../../../wsl-guest/plugins/installation/plugin-sources'
import type { ManagedHookDetectionSettings } from './managed-hook-detection-commands'

export function openCodePluginSettingsKey(_settings: ManagedHookDetectionSettings): string {
  return 'pi-only'
}

export function selectOpenCodePluginSources(
  sources: PluginSources,
  _settings: ManagedHookDetectionSettings
): PluginSources {
  return sources
}
