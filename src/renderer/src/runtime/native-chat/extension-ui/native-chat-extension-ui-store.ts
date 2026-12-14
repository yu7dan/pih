import {
  NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS,
  readNativeChatExtensionUiPublicationFromFrame,
  type NativeChatExtensionUiNotification,
  type NativeChatExtensionUiPrefill,
  type NativeChatExtensionUiPublication,
  type NativeChatExtensionUiStatusSlot,
  type NativeChatExtensionUiWidget
} from '../../../../../shared/native-chat/extension-ui'

export type NativeChatExtensionUiClientState = {
  sequence: number
  tabTitle: string | null
  statusSlots: readonly NativeChatExtensionUiStatusSlot[]
  widgets: readonly NativeChatExtensionUiWidget[]
  pendingNotifications: readonly NativeChatExtensionUiNotification[]
  pendingPrefill: NativeChatExtensionUiPrefill | null
}

export const EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE: NativeChatExtensionUiClientState = {
  sequence: 0,
  tabTitle: null,
  statusSlots: [],
  widgets: [],
  pendingNotifications: [],
  pendingPrefill: null
}

type SessionEntry = {
  state: NativeChatExtensionUiClientState
  listeners: Set<() => void>
  refs: number
  seenNotificationIds: Set<string>
  appliedPrefillRevision: number
}

const sessions = new Map<string, SessionEntry>()
const MAX_SEEN_NOTIFICATIONS = 128

function emptyEntry(): SessionEntry {
  return {
    state: EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE,
    listeners: new Set(),
    refs: 0,
    seenNotificationIds: new Set(),
    appliedPrefillRevision: 0
  }
}

function ensureEntry(sessionId: string): SessionEntry {
  const existing = sessions.get(sessionId)
  if (existing) {
    return existing
  }
  const created = emptyEntry()
  sessions.set(sessionId, created)
  return created
}

function notify(entry: SessionEntry): void {
  entry.listeners.forEach((listener) => listener())
}

function rememberNotification(entry: SessionEntry, id: string): boolean {
  if (entry.seenNotificationIds.has(id)) {
    return false
  }
  entry.seenNotificationIds.add(id)
  while (entry.seenNotificationIds.size > MAX_SEEN_NOTIFICATIONS) {
    const oldest = entry.seenNotificationIds.values().next().value
    if (oldest === undefined) {
      break
    }
    entry.seenNotificationIds.delete(oldest)
  }
  return true
}

function applyPublication(
  sessionId: string,
  publication: NativeChatExtensionUiPublication,
  baseline: boolean
): boolean {
  const entry = ensureEntry(sessionId)
  const notifications: NativeChatExtensionUiNotification[] = []
  for (const notification of publication.notifications) {
    if (rememberNotification(entry, notification.id) && !baseline) {
      notifications.push(notification)
    }
  }
  let pendingPrefill = entry.state.pendingPrefill
  if (publication.prefill && publication.prefill.revision > entry.appliedPrefillRevision) {
    entry.appliedPrefillRevision = publication.prefill.revision
    if (!baseline && (!pendingPrefill || publication.prefill.revision >= pendingPrefill.revision)) {
      pendingPrefill = publication.prefill
    }
  }
  const pendingNotifications =
    notifications.length === 0
      ? entry.state.pendingNotifications
      : [...entry.state.pendingNotifications, ...notifications].slice(
          -NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS
        )
  entry.state = {
    sequence: publication.sequence,
    tabTitle: publication.state.tabTitle,
    statusSlots: publication.state.statusSlots,
    widgets: publication.state.widgets,
    pendingNotifications,
    pendingPrefill
  }
  notify(entry)
  return true
}

function clearEntry(sessionId: string, entry: SessionEntry): void {
  entry.seenNotificationIds.clear()
  entry.appliedPrefillRevision = 0
  entry.state = EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE
  notify(entry)
  if (entry.refs <= 0 && entry.listeners.size === 0) {
    sessions.delete(sessionId)
  }
}

export function getNativeChatExtensionUiClientState(
  sessionId: string
): NativeChatExtensionUiClientState {
  return sessions.get(sessionId)?.state ?? EMPTY_NATIVE_CHAT_EXTENSION_UI_CLIENT_STATE
}

export function subscribeNativeChatExtensionUi(
  sessionId: string,
  listener: () => void
): () => void {
  const entry = ensureEntry(sessionId)
  entry.listeners.add(listener)
  return () => {
    entry.listeners.delete(listener)
    if (entry.refs <= 0 && entry.listeners.size === 0) {
      sessions.delete(sessionId)
    }
  }
}

export function retainNativeChatExtensionUi(sessionId: string): () => void {
  const entry = ensureEntry(sessionId)
  entry.refs += 1
  let released = false
  return () => {
    if (released) {
      return
    }
    released = true
    entry.refs -= 1
    if (entry.refs <= 0 && entry.listeners.size === 0) {
      sessions.delete(sessionId)
    }
  }
}

/** Consume additive extension UI state published on the structured session subscription stream. */
export function applyNativeChatExtensionUiTransportEvent(
  sessionId: string,
  frame: unknown
): boolean {
  if (typeof frame !== 'object' || frame === null) {
    return false
  }
  if ('type' in frame && frame.type === 'end') {
    const entry = sessions.get(sessionId)
    if (entry) {
      clearEntry(sessionId, entry)
    }
    return true
  }
  const field = readNativeChatExtensionUiPublicationFromFrame(frame)
  if (!field.present) {
    return false
  }
  if (field.publication === null) {
    if (!('extensionUi' in frame) || frame.extensionUi !== null) {
      return false
    }
    const entry = sessions.get(sessionId)
    if (entry) {
      clearEntry(sessionId, entry)
    }
    return true
  }
  const type = 'type' in frame ? frame.type : undefined
  const baseline = type === 'snapshot' || type === 'reset'
  return applyPublication(sessionId, field.publication, baseline)
}

export function drainNativeChatExtensionUiNotifications(
  sessionId: string
): NativeChatExtensionUiNotification[] {
  const entry = sessions.get(sessionId)
  if (!entry || entry.state.pendingNotifications.length === 0) {
    return []
  }
  const notifications = [...entry.state.pendingNotifications]
  entry.state = { ...entry.state, pendingNotifications: [] }
  notify(entry)
  return notifications
}

export function consumeNativeChatExtensionUiPrefill(sessionId: string, revision: number): void {
  const entry = sessions.get(sessionId)
  if (!entry?.state.pendingPrefill || entry.state.pendingPrefill.revision !== revision) {
    return
  }
  entry.state = { ...entry.state, pendingPrefill: null }
  notify(entry)
}

export function clearNativeChatExtensionUiSession(sessionId: string): void {
  const entry = sessions.get(sessionId)
  if (entry) {
    clearEntry(sessionId, entry)
  }
}
