import {
  NATIVE_CHAT_EXTENSION_UI_MAX_PREFILL_CHARS,
  NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS,
  NATIVE_CHAT_EXTENSION_UI_MAX_TITLE_CHARS,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES,
  NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINE_CHARS,
  type NativeChatExtensionUiEvent,
  type NativeChatExtensionUiTone,
  type NativeChatExtensionUiWidgetPlacement
} from './native-chat-extension-ui-types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function tone(value: unknown): NativeChatExtensionUiTone | undefined {
  return value === 'info' || value === 'warning' || value === 'error' ? value : undefined
}

function placement(value: unknown): NativeChatExtensionUiWidgetPlacement {
  return value === 'belowEditor' ? 'belowEditor' : 'aboveEditor'
}

function extensionId(value: unknown): { id?: string | number } {
  return typeof value === 'string' || typeof value === 'number' ? { id: value } : {}
}

export function truncateExtensionUiText(value: string, maxChars: number): string {
  return value.length > maxChars ? value.slice(0, maxChars) : value
}

function parseWidgetLines(raw: unknown): readonly string[] | null {
  if (raw === null || raw === undefined) {
    return null
  }
  if (!Array.isArray(raw)) {
    return null
  }
  const lines: string[] = []
  for (const line of raw.slice(0, NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINES)) {
    if (typeof line !== 'string') {
      continue
    }
    lines.push(truncateExtensionUiText(line, NATIVE_CHAT_EXTENSION_UI_MAX_WIDGET_LINE_CHARS))
  }
  return lines
}

function parseTypedEvent(raw: Record<string, unknown>): NativeChatExtensionUiEvent | null {
  switch (raw.type) {
    case 'notify': {
      if (typeof raw.message !== 'string') {
        return null
      }
      return {
        type: 'notify',
        ...extensionId(raw.id),
        message: truncateExtensionUiText(
          raw.message,
          NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS
        ),
        notifyType: tone(raw.notifyType) ?? tone(raw.severity) ?? 'info'
      }
    }
    case 'status': {
      if (typeof raw.key !== 'string') {
        return null
      }
      const text =
        typeof raw.text === 'string'
          ? truncateExtensionUiText(raw.text, NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS)
          : null
      return {
        type: 'status',
        ...extensionId(raw.id),
        key: raw.key,
        text,
        severity: tone(raw.severity) ?? tone(raw.notifyType) ?? 'info'
      }
    }
    case 'widget': {
      if (typeof raw.key !== 'string') {
        return null
      }
      return {
        type: 'widget',
        ...extensionId(raw.id),
        key: raw.key,
        lines: parseWidgetLines(raw.lines),
        placement: placement(raw.placement)
      }
    }
    case 'title': {
      if (typeof raw.title !== 'string') {
        return null
      }
      return {
        type: 'title',
        ...extensionId(raw.id),
        title: truncateExtensionUiText(raw.title, NATIVE_CHAT_EXTENSION_UI_MAX_TITLE_CHARS)
      }
    }
    case 'prefill': {
      if (typeof raw.text !== 'string') {
        return null
      }
      return {
        type: 'prefill',
        ...extensionId(raw.id),
        text: truncateExtensionUiText(raw.text, NATIVE_CHAT_EXTENSION_UI_MAX_PREFILL_CHARS)
      }
    }
    default:
      return null
  }
}

function parseMethodFrame(raw: Record<string, unknown>): NativeChatExtensionUiEvent | null {
  switch (raw.method) {
    case 'notify': {
      if (typeof raw.message !== 'string') {
        return null
      }
      return {
        type: 'notify',
        ...extensionId(raw.id),
        message: truncateExtensionUiText(
          raw.message,
          NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS
        ),
        notifyType: tone(raw.notifyType) ?? 'info'
      }
    }
    case 'setStatus': {
      if (typeof raw.statusKey !== 'string') {
        return null
      }
      const text =
        typeof raw.statusText === 'string'
          ? truncateExtensionUiText(raw.statusText, NATIVE_CHAT_EXTENSION_UI_MAX_STATUS_TEXT_CHARS)
          : null
      return {
        type: 'status',
        ...extensionId(raw.id),
        key: raw.statusKey,
        text,
        severity: tone(raw.severity) ?? 'info'
      }
    }
    case 'setWidget': {
      if (typeof raw.widgetKey !== 'string') {
        return null
      }
      return {
        type: 'widget',
        ...extensionId(raw.id),
        key: raw.widgetKey,
        lines: parseWidgetLines(raw.widgetLines),
        placement: placement(raw.widgetPlacement)
      }
    }
    case 'setTitle': {
      if (typeof raw.title !== 'string') {
        return null
      }
      return {
        type: 'title',
        ...extensionId(raw.id),
        title: truncateExtensionUiText(raw.title, NATIVE_CHAT_EXTENSION_UI_MAX_TITLE_CHARS)
      }
    }
    case 'setEditorText':
    case 'set_editor_text': {
      if (typeof raw.text !== 'string') {
        return null
      }
      return {
        type: 'prefill',
        ...extensionId(raw.id),
        text: truncateExtensionUiText(raw.text, NATIVE_CHAT_EXTENSION_UI_MAX_PREFILL_CHARS)
      }
    }
    default:
      return null
  }
}

/** Accepts either the typed event or the raw Pi frame method shape and bounds its payload. */
export function nativeChatExtensionUiEventFromRaw(raw: unknown): NativeChatExtensionUiEvent | null {
  if (!isRecord(raw)) {
    return null
  }
  if (typeof raw.type === 'string') {
    return parseTypedEvent(raw)
  }
  if (typeof raw.method === 'string') {
    return parseMethodFrame(raw)
  }
  return null
}
