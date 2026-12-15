import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'
import { captureNativeChatComposerFocusIntent } from '@/components/native-chat/composer/focus/native-chat-composer-focus-intent'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import type { LaunchSource } from '../../../../../shared/agent-status/identity/agent-launch-source-types'

/** Pi-first primary action for the new-tab menu, landing, and command palette. */
export function launchPiChatInGroup({
  worktreeId,
  groupId,
  launchSource = 'tab_bar_quick_launch',
  onFocusChat
}: {
  worktreeId: string
  groupId?: string
  launchSource?: LaunchSource
  onFocusChat?: (tabId: string) => void
}): boolean {
  const result = launchAgentInNewTabWithOutcome({
    requestId: createNonSecureContextUuid(),
    focusIntent: captureNativeChatComposerFocusIntent(),
    requestedSurface: 'chat',
    agent: 'pi',
    worktreeId,
    ...(groupId ? { groupId } : {}),
    launchSource
  })
  if (!result || 'refused' in result) {
    return false
  }
  if (result.surface.kind === 'local-chat') {
    onFocusChat?.(result.surface.tabId)
  }
  return true
}
