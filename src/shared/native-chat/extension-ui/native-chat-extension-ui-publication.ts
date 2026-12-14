import { truncateExtensionUiText } from './native-chat-extension-ui-event'
import {
  NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS,
  NATIVE_CHAT_EXTENSION_UI_MAX_PREFILL_CHARS,
  NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS,
  NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS,
  NATIVE_CHAT_EXTENSION_UI_MAX_TITLE_CHARS,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGETS,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINE_CHARS,
  type NativeChatExtensionUiNotification,
  type NativeChatExtensionUiPrefill,
  type NativeChatExtensionUiPublication,
  type NativeChatExtensionUiStatusSlot,
  type NativeChatExtensionUiTone,
  type NativeChatExtensionUiWidget
} from './native-chat-extension-ui-types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function tone(value: unknown): NativeChatExtensionUiTone {
  return value === 'warning' || value === 'error' ? value : 'info'
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

function parseStatusSlots(raw: unknown): readonly NativeChatExtensionUiStatusSlot[] {
  if (!Array.isArray(raw)) {
    return []
  }
  const slots: NativeChatExtensionUiStatusSlot[] = []
  for (const item of raw.slice(0, NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_SLOTS)) {
    if (!isRecord(item) || typeof item.key !== 'string' || typeof item.text !== 'string') {
      continue
    }
    const key = item.key.trim()
    const text = item.text.trim()
    if (!key || !text) {
      continue
    }
    slots.push({
      key,
      text: truncateExtensionUiText(text, NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS),
      severity: tone(item.severity)
    })
  }
  return slots
}

function parseWidgets(raw: unknown): readonly NativeChatExtensionUiWidget[] {
  if (!Array.isArray(raw)) {
    return []
  }
  const widgets: NativeChatExtensionUiWidget[] = []
  for (const item of raw.slice(0, NATIVE_CHAT_EXTENSION_UI_MAX_WIDGETS)) {
    if (!isRecord(item) || typeof item.key !== 'string' || !Array.isArray(item.lines)) {
      continue
    }
    const key = item.key.trim()
    const lines = item.lines
      .slice(0, NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES)
      .filter((line): line is string => typeof line === 'string')
      .map((line) => truncateExtensionUiText(line, NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINE_CHARS))
    if (!key || lines.length === 0) {
      continue
    }
    widgets.push({
      key,
      lines,
      placement: item.placement === 'belowEditor' ? 'belowEditor' : 'aboveEditor'
    })
  }
  return widgets
}

function parseNotifications(raw: unknown): readonly NativeChatExtensionUiNotification[] {
  if (!Array.isArray(raw)) {
    return []
  }
  const notifications: NativeChatExtensionUiNotification[] = []
  for (const item of raw.slice(-NATIVE_CHAT_EXTENSION_UI_MAX_NOTIFICATIONS)) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.message !== 'string' ||
      item.message.trim().length === 0
    ) {
      continue
    }
    notifications.push({
      id: item.id.slice(0, 64),
      sequence: finiteNumber(item.sequence),
      message: truncateExtensionUiText(
        item.message.trim(),
        NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS
      ),
      notifyType: tone(item.notifyType),
      at: finiteNumber(item.at)
    })
  }
  return notifications
}

function parsePrefill(raw: unknown): NativeChatExtensionUiPrefill | null {
  if (!isRecord(raw) || typeof raw.text !== 'string') {
    return null
  }
  return {
    text: truncateExtensionUiText(raw.text, NATIVE_CHAT_EXTENSION_UI_MAX_PREFILL_CHARS),
    revision: finiteNumber(raw.revision)
  }
}

/** Defensive wire parser: renderer state only ever accepts bounded, sanitized publication fields. */
export function parseNativeChatExtensionUiPublication(
  raw: unknown
): NativeChatExtensionUiPublication | null {
  if (!isRecord(raw) || !isRecord(raw.state)) {
    return null
  }
  const title =
    typeof raw.state.tabTitle === 'string'
      ? truncateExtensionUiText(
          raw.state.tabTitle.trim(),
          NATIVE_CHAT_EXTENSION_UI_MAX_TITLE_CHARS
        ) || null
      : null
  return {
    sequence: finiteNumber(raw.sequence),
    state: {
      tabTitle: title,
      statusSlots: parseStatusSlots(raw.state.statusSlots),
      widgets: parseWidgets(raw.state.widgets)
    },
    notifications: parseNotifications(raw.notifications),
    prefill: parsePrefill(raw.prefill)
  }
}

/** Distinguishes an older host omitting the field from an explicit clear (`null`). */
export function readNativeChatExtensionUiPublicationFromFrame(
  frame: unknown
): { present: false } | { present: true; publication: NativeChatExtensionUiPublication | null } {
  if (!isRecord(frame) || !('extensionUi' in frame)) {
    return { present: false }
  }
  return {
    present: true,
    publication: parseNativeChatExtensionUiPublication(frame.extensionUi)
  }
}
