import type { RefObject } from 'react'
import { BotServerOutageCard } from '@/components/bots/BotServerOutageCard'
import { structuredAgentSessionDraftScopeKey } from '@/components/native-chat/drafts/native-chat-draft-scope'
import { NativeChatComposer } from '../../composer/NativeChatComposer'
import type { NativeChatComposerHandle } from '../../composer/native-chat-composer-types'
import { NativeChatInstallSlot } from '../../host-access/NativeChatInstallSlot'
import type { NativeChatStructuredViewProps } from '../../native-chat-view-types'
import { useNativeChatShellTerminalActionForWorkspace } from '../../composer/controls/shell-card/use-native-chat-shell-terminal-action'
import { NativeChatDockStandaloneJoinedCardSlot } from './native-chat-dock-joined-card'
import { NativeChatExtensionUiStatusRail } from '../../extension-ui/NativeChatExtensionUiStatusRail'
import { NativeChatExtensionUiWidgetStrip } from '../../extension-ui/NativeChatExtensionUiWidgetStrip'
import { useNativeChatExtensionUi } from '../../extension-ui/use-native-chat-extension-ui'

type ComposerProps = Parameters<typeof NativeChatComposer>[0]

/** Bottom of a structured chat's dock: standalone joined card (when no joinable surface is shown),
 *  bot server outage recovery, agent install slot, and the chat composer. */
export function NativeChatStructuredDockFooter({
  pane,
  paneKey,
  composerRef,
  composerShown,
  botServerDown,
  hostOutage,
  install,
  agentLabel,
  setupFailedInCard,
  composerStopControls,
  steerHead,
  transport,
  notices,
  messages
}: {
  pane: Omit<NativeChatStructuredViewProps, 'mode'>
  paneKey: string
  composerRef: RefObject<NativeChatComposerHandle | null>
  composerShown: boolean
  botServerDown: boolean
  hostOutage: Parameters<typeof BotServerOutageCard>[0]['outage'] | null
  install: Parameters<typeof NativeChatInstallSlot>[0]['install'] & {
    unavailableHint?: string
  }
  agentLabel: string
  setupFailedInCard: boolean
  composerStopControls: Partial<ComposerProps>
  steerHead: ComposerProps['steerHead']
  transport: ComposerProps['structuredTransport']
  notices: ComposerProps['notices']
  messages: NonNullable<ComposerProps['recallSource']>['messages']
}): React.JSX.Element {
  const shellTerminal = useNativeChatShellTerminalActionForWorkspace(pane.worktreeId, pane.groupId)
  const extensionUi = useNativeChatExtensionUi({
    sessionId: pane.sessionId,
    composerRef,
    composerReady: composerShown && install.slot.kind !== 'install'
  })
  return (
    <>
      <NativeChatDockStandaloneJoinedCardSlot />
      {botServerDown && hostOutage ? (
        <BotServerOutageCard key={hostOutage.environmentId} outage={hostOutage} />
      ) : null}
      {composerShown && (
        <NativeChatInstallSlot
          install={install}
          agentLabel={agentLabel}
          inCard={setupFailedInCard}
        />
      )}
      <NativeChatExtensionUiWidgetStrip widgets={extensionUi.widgets} placement="aboveEditor" />
      {composerShown ? (
        <NativeChatComposer
          ref={composerRef}
          terminalTabId={pane.tabId}
          paneKey={paneKey}
          draftScopeKey={structuredAgentSessionDraftScopeKey(pane.sessionId)}
          targetPtyId={null}
          agent={pane.agent}
          {...composerStopControls}
          unavailableHint={install.unavailableHint}
          steerHead={steerHead}
          structuredTransport={transport}
          notices={notices}
          {...(shellTerminal
            ? {
                onSwitchToTerminal: shellTerminal.onOpenTerminal,
                shellTerminalAction: shellTerminal.terminalAction
              }
            : {})}
          recallSource={{ messages, withoutImageMarkers: true }}
        />
      ) : null}
      <NativeChatExtensionUiWidgetStrip widgets={extensionUi.widgets} placement="belowEditor" />
      <NativeChatExtensionUiStatusRail statusSlots={extensionUi.statusSlots} />
    </>
  )
}
