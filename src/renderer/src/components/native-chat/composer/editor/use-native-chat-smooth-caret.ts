// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-16: wires the P2 smooth-caret controller to Pih's own composer
// editor as a default-on typing overlay; Prism host selectors dropped, reduced motion/IME safe.

import { useEffect } from 'react'
import {
  createSmoothCaretController,
  type CaretInputEvent,
  type SmoothCaretController
} from '@/lib/motion'

const EDITOR_SELECTOR = '[data-native-chat-prompt-editor="true"]'

type SharedCaret = {
  controller: SmoothCaretController
  users: number
  cleanup: () => void
}

const shared = new WeakMap<Document, SharedCaret>()

function attachDocumentCaret(doc: Document): SharedCaret {
  const controller = createSmoothCaretController({ document: doc, editorSelector: EDITOR_SELECTOR })
  const notify = (event: Event): void => {
    const target = event.target instanceof Element ? event.target : null
    const input: CaretInputEvent = {
      type: event.type,
      data: 'data' in event && typeof event.data === 'string' ? event.data : null,
      inputType:
        'inputType' in event && typeof event.inputType === 'string' ? event.inputType : undefined,
      isComposing: 'isComposing' in event && event.isComposing === true
    }
    controller.notifyInput(input, target)
  }
  const events = ['input', 'compositionstart', 'compositionupdate', 'compositionend'] as const
  for (const type of events) {
    doc.addEventListener(type, notify, true)
  }
  const cleanup = (): void => {
    for (const type of events) {
      doc.removeEventListener(type, notify, true)
    }
    controller.dispose()
  }
  return { controller, users: 0, cleanup }
}

/** Default-on smooth caret for every mounted Pi composer; reduced motion disables the overlay. */
export function useNativeChatSmoothCaret(): void {
  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }
    let entry = shared.get(document)
    if (!entry) {
      entry = attachDocumentCaret(document)
      shared.set(document, entry)
    }
    entry.users += 1
    const current = entry
    current.controller.schedule()
    return () => {
      current.users -= 1
      if (current.users <= 0) {
        current.cleanup()
        shared.delete(document)
      }
    }
  }, [])
}
