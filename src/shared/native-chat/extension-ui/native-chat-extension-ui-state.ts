import {
  NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS,
  NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGETS,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES,
  NATIVE_CHAT_EXTENSION_UI_NOTIFICATION_DEDUPE_MS,
  type NativeChatExtensionUiEvent,
  type NativeChatExtensionUiNotification,
  type NativeChatExtensionUiState,
  type NativeChatExtensionUiStatusSlot,
  type NativeChatExtensionUiWidget
} from './native-chat-extension-ui-types'

function cleanKey(key: string): string | null {
  const trimmed = key.trim()
  return trimmed.length > 0 ? trimmed : null
}

function upsertByKey<T extends { key: string }>(
  items: readonly T[],
  next: T,
  cap: number
): readonly T[] {
  const index = items.findIndex((item) => item.key === next.key)
  if (index !== -1) {
    return items.map((item, current) => (current === index ? next : item))
  }
  const appended = [...items, next]
  return appended.length > cap ? appended.slice(appended.length - cap) : appended
}

function removeByKey<T extends { key: string }>(items: readonly T[], key: string): readonly T[] {
  return items.filter((item) => item.key !== key)
}

function reduceStatus(
  state: NativeChatExtensionUiState,
  event: Extract<NativeChatExtensionUiEvent, { type: 'status' }>
): NativeChatExtensionUiState {
  const key = cleanKey(event.key)
  if (!key) {
    return state
  }
  const text = event.text?.trim() ?? ''
  if (text.length === 0) {
    const statusSlots = removeByKey(state.statusSlots, key)
    return statusSlots.length === state.statusSlots.length ? state : { ...state, statusSlots }
  }
  const slot: NativeChatExtensionUiStatusSlot = {
    key,
    text,
    severity: event.severity ?? 'info'
  }
  const existing = state.statusSlots.find((item) => item.key === key)
  if (existing && existing.text === slot.text && existing.severity === slot.severity) {
    return state
  }
  return {
    ...state,
    statusSlots: upsertByKey(state.statusSlots, slot, NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS)
  }
}

function sameLines(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((line, index) => line === right[index])
}

function reduceWidget(
  state: NativeChatExtensionUiState,
  event: Extract<NativeChatExtensionUiEvent, { type: 'widget' }>
): NativeChatExtensionUiState {
  const key = cleanKey(event.key)
  if (!key) {
    return state
  }
  const lines =
    event.lines && event.lines.length > 0
      ? event.lines.slice(0, NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES)
      : null
  if (!lines) {
    const widgets = removeByKey(state.widgets, key)
    return widgets.length === state.widgets.length ? state : { ...state, widgets }
  }
  const widget: NativeChatExtensionUiWidget = {
    key,
    lines,
    placement: event.placement ?? 'aboveEditor'
  }
  const existing = state.widgets.find((item) => item.key === key)
  if (
    existing &&
    existing.placement === widget.placement &&
    sameLines(existing.lines, widget.lines)
  ) {
    return state
  }
  return {
    ...state,
    widgets: upsertByKey(state.widgets, widget, NATIVE_CHAT_EXTENSION_UI_MAX_WIDGETS)
  }
}

function reduceTitle(
  state: NativeChatExtensionUiState,
  event: Extract<NativeChatExtensionUiEvent, { type: 'title' }>
): NativeChatExtensionUiState {
  const title = event.title.trim()
  const next = title.length > 0 ? title : null
  return next === state.tabTitle ? state : { ...state, tabTitle: next }
}

function reduceNotify(
  state: NativeChatExtensionUiState,
  event: Extract<NativeChatExtensionUiEvent, { type: 'notify' }>,
  sequence: number,
  now: number
): NativeChatExtensionUiState {
  const message = event.message.trim()
  if (message.length === 0) {
    return state
  }
  const notifyType = event.notifyType ?? event.severity ?? 'info'
  const last = state.notifications.at(-1)
  if (
    last &&
    last.message === message &&
    last.notifyType === notifyType &&
    now - last.at < NATIVE_CHAT_EXTENSION_UI_NOTIFICATION_DEDUPE_MS
  ) {
    return state
  }
  const notification: NativeChatExtensionUiNotification = {
    id: `n:${sequence}`,
    sequence,
    message,
    notifyType,
    at: now
  }
  const appended = [...state.notifications, notification]
  return {
    ...state,
    sequence,
    notifications:
      appended.length > NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS
        ? appended.slice(appended.length - NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS)
        : appended
  }
}

/** Pure, capped reducer shared by the host publication store and tests. */
export function reduceNativeChatExtensionUiEvent(
  state: NativeChatExtensionUiState,
  event: NativeChatExtensionUiEvent,
  now: number = Date.now()
): NativeChatExtensionUiState {
  const sequence = state.sequence + 1
  switch (event.type) {
    case 'status': {
      const next = reduceStatus(state, event)
      return next === state ? state : { ...next, sequence }
    }
    case 'widget': {
      const next = reduceWidget(state, event)
      return next === state ? state : { ...next, sequence }
    }
    case 'title': {
      const next = reduceTitle(state, event)
      return next === state ? state : { ...next, sequence }
    }
    case 'prefill': {
      const prefill = { text: event.text, revision: sequence }
      return { ...state, sequence, prefill }
    }
    case 'notify': {
      const next = reduceNotify(state, event, sequence, now)
      return next === state ? state : next
    }
  }
}
