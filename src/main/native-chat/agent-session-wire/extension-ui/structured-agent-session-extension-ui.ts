import {
  emptyNativeChatExtensionUiState,
  nativeChatExtensionUiEventFromRaw,
  nativeChatExtensionUiPublication,
  reduceNativeChatExtensionUiEvent,
  type NativeChatExtensionUiEvent,
  type NativeChatExtensionUiPublication,
  type NativeChatExtensionUiState
} from '../../../../shared/native-chat/extension-ui'

/** Session-scoped non-modal extension UI; bounded, in memory, and cleared when the chat closes. */
export class StructuredAgentSessionExtensionUi {
  private readonly sessions = new Map<string, NativeChatExtensionUiState>()
  readonly hooks = {
    readExtensionUi: (sessionId: string) => this.read(sessionId),
    publishExtensionUi: (sessionId: string, event: NativeChatExtensionUiEvent) =>
      this.publish(sessionId, event)
  }

  constructor(
    private readonly options: {
      onChange?: (sessionId: string) => void
      now?: () => number
    } = {}
  ) {}

  publish(sessionId: string, raw: NativeChatExtensionUiEvent | unknown): void {
    const event = nativeChatExtensionUiEventFromRaw(raw)
    if (!event) {
      return
    }
    const previous = this.sessions.get(sessionId) ?? emptyNativeChatExtensionUiState()
    const next = reduceNativeChatExtensionUiEvent(
      previous,
      event,
      this.options.now?.() ?? Date.now()
    )
    if (next === previous) {
      return
    }
    this.sessions.set(sessionId, next)
    this.options.onChange?.(sessionId)
  }

  read(sessionId: string): NativeChatExtensionUiPublication | null {
    const state = this.sessions.get(sessionId)
    return state ? nativeChatExtensionUiPublication(state) : null
  }

  clear(sessionId: string): void {
    if (this.sessions.delete(sessionId)) {
      this.options.onChange?.(sessionId)
    }
  }

  clearAll(): void {
    const sessions = [...this.sessions.keys()]
    this.sessions.clear()
    for (const sessionId of sessions) {
      this.options.onChange?.(sessionId)
    }
  }
}

export function extensionUiWiring(onChange: (sessionId: string) => void) {
  return new StructuredAgentSessionExtensionUi({ onChange })
}
