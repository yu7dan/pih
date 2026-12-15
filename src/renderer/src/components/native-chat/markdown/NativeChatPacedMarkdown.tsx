import { memo, useRef, type ComponentProps } from 'react'
import { NativeChatMarkdown } from './NativeChatMarkdown'
import { useNativeChatPacedText } from './use-native-chat-paced-text'
import { useKeptMathSelection } from './use-kept-math-selection'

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
  // Words fade in through their own spans (a continuous color transition per word). The P2
  // highlight ink only steps opacity in 60 ms buckets and re-fades text React re-creates when the
  // markdown changes shape, which read as stutter and flicker, so it stays off for transcripts.
  useKeptMathSelection(root, revealing)
  return (
    <PacedMarkdownBody
      {...props}
      ref={root}
      rowKey={rowKey}
      content={paced.text}
      streaming={revealing}
      fadeFrom={paced.fadeFrom}
      fadeHold={paced.fadeHold}
      fadeAnimates={paced.fadeAnimates}
    />
  )
}
