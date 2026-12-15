// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-16: surfaces the cut-crystal thinking slider inline in the
// composer toolbar by default, instead of only inside the model picker popover.

import { useState } from 'react'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../../../shared/native-chat/input/native-chat-session-options'
import { nativeChatSessionOptionDisabledReason } from '../../../../../../shared/native-chat/input/session-options/native-chat-session-option-labels'
import { sayNativeChatSessionOptionTranslated as say } from '../../session/options/controls/native-chat-session-option-labels-text'
import { NativeChatEffortControl } from '../../session/options/controls/NativeChatEffortControl'
import { runSessionOptionSurfaceCall } from '../../session/options/controls/native-chat-session-option-surface-call'

const isEffortLevels = (descriptor: SessionOptionDescriptor): boolean =>
  descriptor.category === 'thought_level' && descriptor.kind.type === 'select' && !descriptor.action

/** The effort option the composer's inline crystal slider reads, or null when none is reported. */
export function findComposerEffortOption(
  snapshot: readonly SessionOptionDescriptor[]
): SessionOptionDescriptor | null {
  return snapshot.find(isEffortLevels) ?? null
}

export function NativeChatComposerEffort({
  surface,
  descriptor
}: {
  surface: SessionOptionsSurface
  descriptor: SessionOptionDescriptor
}): React.JSX.Element {
  const [busy, setBusy] = useState<true | null>(null)
  return (
    <div data-composer-effort="" className="flex h-6 w-[11.5rem] min-w-0 items-center">
      <NativeChatEffortControl
        descriptor={descriptor}
        gone={false}
        busy={busy !== null}
        reason={nativeChatSessionOptionDisabledReason(descriptor.disabledReason, say)}
        part="slider"
        onSet={(value) =>
          runSessionOptionSurfaceCall(true, setBusy, () => surface.setOption(descriptor.id, value))
        }
      />
    </div>
  )
}
