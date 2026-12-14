import { useCallback, useEffect, useSyncExternalStore, type RefObject } from 'react'
import { toast } from 'sonner'
import type { NativeChatExtensionUiNotification } from '../../../../../shared/native-chat/extension-ui'
import type { NativeChatComposerHandle } from '../composer/native-chat-composer-types'
import {
  consumeNativeChatExtensionUiPrefill,
  drainNativeChatExtensionUiNotifications,
  getNativeChatExtensionUiClientState,
  retainNativeChatExtensionUi,
  subscribeNativeChatExtensionUi,
  type NativeChatExtensionUiClientState
} from '@/runtime/native-chat/extension-ui/native-chat-extension-ui-store'

type ExtensionComposerHandle = NativeChatComposerHandle & {
  setDraft?: (text: string, options?: { mode?: 'replace' | 'append'; glow?: boolean }) => boolean
  prefill?: (text: string, options?: { append?: boolean; glow?: boolean }) => boolean
}

/** Uses the composer's prefill contract when present, else the base insert seam. */
export function applyNativeChatExtensionUiPrefill(
  handle: NativeChatComposerHandle | null,
  text: string
): boolean {
  if (!handle) {
    return false
  }
  const extensionHandle: ExtensionComposerHandle = handle
  if (extensionHandle.setDraft) {
    return extensionHandle.setDraft(text, { mode: 'append', glow: true })
  }
  if (extensionHandle.prefill) {
    return extensionHandle.prefill(text, { append: true, glow: true })
  }
  if (!handle.acceptsText()) {
    return false
  }
  handle.appendText(text, { glow: true })
  return true
}

function showNotification(
  sessionId: string,
  notification: NativeChatExtensionUiNotification
): void {
  const options = { id: `extension-ui:${sessionId}:${notification.id}` }
  if (notification.notifyType === 'error') {
    toast.error(notification.message, options)
  } else if (notification.notifyType === 'warning') {
    toast.warning(notification.message, options)
  } else {
    toast.info(notification.message, options)
  }
}

function useNativeChatExtensionUiState(sessionId: string): NativeChatExtensionUiClientState {
  useEffect(() => retainNativeChatExtensionUi(sessionId), [sessionId])
  const subscribe = useCallback(
    (listener: () => void) => subscribeNativeChatExtensionUi(sessionId, listener),
    [sessionId]
  )
  const getSnapshot = useCallback(() => getNativeChatExtensionUiClientState(sessionId), [sessionId])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** Read-only title/status/widgets for header and pure surfaces; no toast or prefill side effects. */
export function useNativeChatExtensionUiView(sessionId: string): NativeChatExtensionUiClientState {
  return useNativeChatExtensionUiState(sessionId)
}

export function useNativeChatExtensionUiTitle(sessionId: string): string | null {
  return useNativeChatExtensionUiState(sessionId).tabTitle
}

export function useNativeChatExtensionUi(args: {
  sessionId: string
  composerRef?: RefObject<NativeChatComposerHandle | null>
  composerReady?: boolean
}): NativeChatExtensionUiClientState {
  const { sessionId, composerRef, composerReady = true } = args
  const state = useNativeChatExtensionUiState(sessionId)
  const pendingNotifications = state.pendingNotifications
  useEffect(() => {
    if (pendingNotifications.length === 0) {
      return
    }
    for (const notification of drainNativeChatExtensionUiNotifications(sessionId)) {
      showNotification(sessionId, notification)
    }
  }, [pendingNotifications, sessionId])
  const pendingPrefill = state.pendingPrefill
  useEffect(() => {
    if (!pendingPrefill || !composerReady || !composerRef?.current) {
      return
    }
    if (applyNativeChatExtensionUiPrefill(composerRef.current, pendingPrefill.text)) {
      consumeNativeChatExtensionUiPrefill(sessionId, pendingPrefill.revision)
    }
  }, [composerReady, composerRef, pendingPrefill, sessionId])
  return state
}
