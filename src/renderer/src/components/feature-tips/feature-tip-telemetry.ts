import { normalizeAgentDefaultSurface } from '../../../../shared/native-chat/settings/native-chat-providers'
import type { ChatUiLaunchTipVariant } from '../../../../shared/feature-education/chat-ui-launch-tip-audience'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'

export type OrcaCliFeatureTipSource = 'app_open' | 'manual'
export type OrcaCliFeatureTipSetupResult =
  | 'installed'
  | 'needs_attention'
  | 'dev_preview'
  | 'failed'
export type CmdJPaletteFeatureTipSource = 'app_open' | 'manual'
export type ChatUiFeatureTipAction =
  | 'use_chat_ui'
  | 'stay_in_terminal'
  | 'switch_to_terminal'
  | 'open_settings'
  | 'open_live_switching'
  | 'live_switching_shown'
  | 'dismissed'

export function getOrcaCliFeatureTipTelemetrySource(value: unknown): OrcaCliFeatureTipSource {
  return value === 'app_open' ? 'app_open' : 'manual'
}

export function trackOrcaCliFeatureTipShown(_source: OrcaCliFeatureTipSource): void {}

export function trackOrcaCliFeatureTipSetupClicked(_source: OrcaCliFeatureTipSource): void {}

export function trackOrcaCliFeatureTipSetupResult(
  _source: OrcaCliFeatureTipSource,
  _result: OrcaCliFeatureTipSetupResult
): void {}

export function trackCmdJPaletteFeatureTipShown(_source: CmdJPaletteFeatureTipSource): void {}

export function trackCmdJPaletteFeatureTipAcknowledged(_source: CmdJPaletteFeatureTipSource): void {}

export function trackChatUiFeatureTipShown(_variant: ChatUiLaunchTipVariant): void {}

export function trackChatUiFeatureTipAction(
  _variant: ChatUiLaunchTipVariant,
  _action: ChatUiFeatureTipAction
): void {}

/** Nobody on Chat UI gets the tip. */
export function shouldSuppressAutomaticChatUiLaunchTip(
  settings: Pick<GlobalSettings, 'agentDefaultSurface'> | null
): boolean {
  return normalizeAgentDefaultSurface(settings?.agentDefaultSurface) === 'chat'
}

export function trackChatUiFeatureTipExposure(
  _variant: ChatUiLaunchTipVariant,
  _settings: Pick<GlobalSettings, 'agentDefaultSurface'> | null
): void {}

export function trackAgentDefaultSurfaceChanged(_props: Record<string, unknown>): void {}
