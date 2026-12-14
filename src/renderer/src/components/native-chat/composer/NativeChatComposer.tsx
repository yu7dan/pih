import { NativeChatTextAttachmentScope } from '../media/text/NativeChatTextAttachments'
import { forwardRef, useMemo } from 'react'
import { NativeChatComposerPane } from './NativeChatComposerPane'
import { NativeChatCompactContext } from './controls/native-chat-compact-context'
import type {
  NativeChatComposerHandle,
  NativeChatComposerProps
} from './native-chat-composer-types'

export const NativeChatComposer = forwardRef<NativeChatComposerHandle, NativeChatComposerProps>(
  function NativeChatComposer(props, ref): React.JSX.Element {
    const compact = props.structuredTransport?.compact
    const compactControl = useMemo(() => (compact ? { compact } : {}), [compact])
    return (
      <NativeChatCompactContext.Provider value={compactControl}>
        <NativeChatTextAttachmentScope enabled>
          <NativeChatComposerPane {...props} ref={ref} />
        </NativeChatTextAttachmentScope>
      </NativeChatCompactContext.Provider>
    )
  }
)
