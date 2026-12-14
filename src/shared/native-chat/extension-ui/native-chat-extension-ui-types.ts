export const NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS = 32
export const NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS = 4096
export const NATIVE_CHAT_EXTENSION_UI_MAX_WIDGETS = 8
export const NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES = 100
export const NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINE_CHARS = 1000
export const NATIVE_CHAT_EXTENSION_UI_MAX_TITLE_CHARS = 200
export const NATIVE_CHAT_EXTENSION_UI_MAX_PREFILL_CHARS = 128_000
export const NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS = 12
export const NATIVE_CHAT_EXTENSION_UI_NOTIFICATION_DEDUPE_MS = 1500

export type NativeChatExtensionUiTone = 'info' | 'warning' | 'error'
export type NativeChatExtensionUiSeverity = NativeChatExtensionUiTone
export type NativeChatExtensionUiWidgetPlacement = 'aboveEditor' | 'belowEditor'

export type NativeChatExtensionUiStatusSlot = {
  key: string
  text: string
  severity: NativeChatExtensionUiSeverity
}

export type NativeChatExtensionUiWidget = {
  key: string
  lines: readonly string[]
  placement: NativeChatExtensionUiWidgetPlacement
}

export type NativeChatExtensionUiNotification = {
  id: string
  sequence: number
  message: string
  notifyType: NativeChatExtensionUiTone
  at: number
}

export type NativeChatExtensionUiPrefill = {
  text: string
  revision: number
}

export type NativeChatExtensionUiState = {
  sequence: number
  statusSlots: readonly NativeChatExtensionUiStatusSlot[]
  widgets: readonly NativeChatExtensionUiWidget[]
  tabTitle: string | null
  notifications: readonly NativeChatExtensionUiNotification[]
  prefill: NativeChatExtensionUiPrefill | null
}

export type NativeChatExtensionUiEvent =
  | {
      type: 'notify'
      id?: string | number
      message: string
      notifyType?: NativeChatExtensionUiTone
      severity?: NativeChatExtensionUiTone
    }
  | {
      type: 'status'
      id?: string | number
      key: string
      text: string | null
      severity?: NativeChatExtensionUiSeverity
    }
  | {
      type: 'widget'
      id?: string | number
      key: string
      lines: readonly string[] | null
      placement?: NativeChatExtensionUiWidgetPlacement
    }
  | { type: 'title'; id?: string | number; title: string }
  | { type: 'prefill'; id?: string | number; text: string }

export type NativeChatExtensionUiPersistentState = {
  tabTitle: string | null
  statusSlots: readonly NativeChatExtensionUiStatusSlot[]
  widgets: readonly NativeChatExtensionUiWidget[]
}

/** Published on the structured subscription stream; bounded so a noisy extension cannot grow it. */
export type NativeChatExtensionUiPublication = {
  sequence: number
  state: NativeChatExtensionUiPersistentState
  notifications: readonly NativeChatExtensionUiNotification[]
  prefill: NativeChatExtensionUiPrefill | null
}

export function emptyNativeChatExtensionUiState(): NativeChatExtensionUiState {
  return {
    sequence: 0,
    statusSlots: [],
    widgets: [],
    tabTitle: null,
    notifications: [],
    prefill: null
  }
}

export function nativeChatExtensionUiPublication(
  state: NativeChatExtensionUiState
): NativeChatExtensionUiPublication {
  return {
    sequence: state.sequence,
    state: {
      tabTitle: state.tabTitle,
      statusSlots: state.statusSlots,
      widgets: state.widgets
    },
    notifications: state.notifications,
    prefill: state.prefill
  }
}
