import { describe, expect, it } from 'vitest'
import type { NativeChatExtensionUiPublication } from '../../../../../shared/native-chat/extension-ui'
import {
  EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE,
  applyNativeChatExtensionUiTransportEvent,
  clearNativeChatExtensionUiSession,
  consumeNativeChatExtensionUiPrefill,
  drainNativeChatExtensionUiNotifications,
  getNativeChatExtensionUiClientState,
  retainNativeChatExtensionUi,
  subscribeNativeChatExtensionUi
} from './native-chat-extension-ui-store'

function publication(
  patch: Partial<NativeChatExtensionUiPublication> = {}
): NativeChatExtensionUiPublication {
  return {
    sequence: 1,
    state: {
      tabTitle: null,
      statusSlots: [],
      widgets: []
    },
    notifications: [],
    prefill: null,
    ...patch
  }
}

function batch(sessionId: string, payload: NativeChatExtensionUiPublication | null) {
  return { type: 'batch', sessionId, extensionUi: payload }
}

describe('native chat extension UI renderer store', () => {
  it('applies snapshot state as a baseline without replaying transient actions', () => {
    const session = 'store-snapshot'
    const applied = applyNativeChatExtensionUiTransportEvent(session, {
      type: 'snapshot',
      extensionUi: publication({
        sequence: 4,
        state: {
          tabTitle: 'Plan',
          statusSlots: [{ key: 'build', text: 'running', severity: 'warning' }],
          widgets: [{ key: 'todo', lines: ['one'], placement: 'aboveEditor' }]
        },
        notifications: [{ id: 'n:1', sequence: 1, message: 'old', notifyType: 'info', at: 1 }],
        prefill: { text: 'old draft', revision: 4 }
      })
    })
    expect(applied).toBe(true)
    expect(getNativeChatExtensionUiClientState(session)).toMatchObject({
      tabTitle: 'Plan',
      statusSlots: [{ key: 'build', text: 'running', severity: 'warning' }],
      widgets: [{ key: 'todo', lines: ['one'], placement: 'aboveEditor' }],
      pendingNotifications: [],
      pendingPrefill: null
    })
    // The baseline already recorded the prefill/notification ids, so a later batch does not replay them.
    applyNativeChatExtensionUiTransportEvent(
      session,
      batch(
        session,
        publication({
          sequence: 4,
          state: getNativeChatExtensionUiClientState(session),
          notifications: [{ id: 'n:1', sequence: 1, message: 'old', notifyType: 'info', at: 1 }],
          prefill: { text: 'old draft', revision: 4 }
        })
      )
    )
    expect(getNativeChatExtensionUiClientState(session).pendingNotifications).toEqual([])
    expect(getNativeChatExtensionUiClientState(session).pendingPrefill).toBeNull()
  })

  it('queues live notifications once, drains them, and consumes prefill revisions once', () => {
    const session = 'store-live'
    const notify = publication({
      sequence: 2,
      notifications: [{ id: 'n:2', sequence: 2, message: 'hello', notifyType: 'error', at: 2 }],
      prefill: { text: 'draft', revision: 2 }
    })
    applyNativeChatExtensionUiTransportEvent(session, batch(session, notify))
    expect(getNativeChatExtensionUiClientState(session).pendingNotifications).toHaveLength(1)
    expect(getNativeChatExtensionUiClientState(session).pendingPrefill).toEqual({
      text: 'draft',
      revision: 2
    })
    expect(drainNativeChatExtensionUiNotifications(session)).toHaveLength(1)
    expect(drainNativeChatExtensionUiNotifications(session)).toEqual([])
    // Repeating the same publication does not re-queue notification or prefill.
    applyNativeChatExtensionUiTransportEvent(session, batch(session, notify))
    expect(getNativeChatExtensionUiClientState(session).pendingNotifications).toEqual([])
    expect(getNativeChatExtensionUiClientState(session).pendingPrefill?.revision).toBe(2)
    consumeNativeChatExtensionUiPrefill(session, 2)
    expect(getNativeChatExtensionUiClientState(session).pendingPrefill).toBeNull()
  })

  it('clears on explicit null or end, ignores frames without the field, and releases storage', () => {
    const session = 'store-clear'
    const release = retainNativeChatExtensionUi(session)
    let notifications = 0
    const unsubscribe = subscribeNativeChatExtensionUi(session, () => {
      notifications += 1
    })
    applyNativeChatExtensionUiTransportEvent(session, { type: 'batch' })
    expect(getNativeChatExtensionUiClientState(session)).toBe(
      EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE
    )
    applyNativeChatExtensionUiTransportEvent(session, { type: 'batch', extensionUi: 'bad' })
    expect(getNativeChatExtensionUiClientState(session)).toBe(
      EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE
    )
    applyNativeChatExtensionUiTransportEvent(
      session,
      batch(session, publication({ state: { tabTitle: 'T', statusSlots: [], widgets: [] } }))
    )
    expect(getNativeChatExtensionUiClientState(session).tabTitle).toBe('T')
    expect(notifications).toBeGreaterThan(0)
    applyNativeChatExtensionUiTransportEvent(session, batch(session, null))
    expect(getNativeChatExtensionUiClientState(session).tabTitle).toBeNull()
    applyNativeChatExtensionUiTransportEvent(
      session,
      batch(
        session,
        publication({
          sequence: 2,
          notifications: [
            { id: 'n:2', sequence: 2, message: 'after clear', notifyType: 'info', at: 2 }
          ]
        })
      )
    )
    expect(getNativeChatExtensionUiClientState(session).pendingNotifications).toHaveLength(1)
    clearNativeChatExtensionUiSession(session)
    expect(getNativeChatExtensionUiClientState(session).pendingNotifications).toEqual([])
    unsubscribe()
    release()
    expect(getNativeChatExtensionUiClientState(session)).toBe(
      EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE
    )
  })

  it('clears on stream end', () => {
    const session = 'store-end'
    applyNativeChatExtensionUiTransportEvent(
      session,
      batch(session, publication({ state: { tabTitle: 'X', statusSlots: [], widgets: [] } }))
    )
    applyNativeChatExtensionUiTransportEvent(session, { type: 'end' })
    expect(getNativeChatExtensionUiClientState(session).tabTitle).toBeNull()
  })
})
