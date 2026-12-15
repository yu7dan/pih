import { memo, useRef, type ComponentProps } from 'react'
import { NativeChatMarkdown } from './NativeChatMarkdown'
import { useNativeChatPacedText } from './use-native-chat-paced-text'
import { useKeptMathSelection } from './use-kept-math-selection'
import { useNativeChatStreamInk } from '../messages/stream/native-chat-stream-ink'

/** A save the reveal takes in changes its state, not the text drawn yet; that renders no reply. */
const PacedMarkdownBody = memo(NativeChatMarkdown)

/** Isolate paced text updates so animation frames do not rerender the rest of the row. */
export function NativeChatPacedMarkdown({
  rowKey,
  content,
  streaming,
  savedRevision,
  ...props
}: Omit<
  ComponentProps<typeof NativeChatMarkdown>,
  'growing' | 'fadeFrom' | 'fadeHold' | 'fadeAnimates'
> & {
  rowKey: string
  streaming: boolean
  /** The row's saved journal revision, where it has one. */
  savedRevision?: number
}): React.JSX.Element {
  const root = useRef<HTMLDivElement | null>(null)
  const paced = useNativeChatPacedText(rowKey, content, streaming, root, savedRevision)
  const revealing = streaming || paced.revealing
  // P2 ink fade replaces the per-word spans when the engine supports it; otherwise keep them.
  const ink = useNativeChatStreamInk(root, { active: revealing, resetKey: rowKey })
  useKeptMathSelection(root, revealing)
  return (
    <PacedMarkdownBody
      {...props}
      ref={root}
      rowKey={rowKey}
      content={paced.text}
      streaming={revealing}
      fadeFrom={ink.engaged ? undefined : paced.fadeFrom}
      fadeHold={ink.engaged ? undefined : paced.fadeHold}
      fadeAnimates={paced.fadeAnimates}
    />
  )
}
