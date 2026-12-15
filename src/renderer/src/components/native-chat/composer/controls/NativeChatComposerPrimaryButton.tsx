import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { PRESSABLE_SPRING_CLASS } from '@/components/agent/motion/motion-tokens'

/** The composer's round primary action (Send, Stop, Steer). `compact` fits a one-line box, beside its + button. */
export function NativeChatComposerPrimaryButton({
  variant = 'composer-primary',
  size = 'default',
  focusComposer,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'size' | 'onMouseDown'> & {
  size?: 'default' | 'compact'
  focusComposer?: () => void
}): React.JSX.Element {
  return (
    <Button
      type="button"
      variant={variant}
      size={size === 'compact' ? 'icon-round-compact' : 'icon-round'}
      className={cn(PRESSABLE_SPRING_CLASS, 'motion-safe:active:scale-[0.93]', className)}
      {...props}
      onMouseDown={(event) => {
        // A press keeps focus where it was; a focused button drops it to <body> when it disables.
        event.preventDefault()
        // Except in another split's chat editor, where Cmd/Ctrl+Enter would still send that chat's draft.
        const button = event.currentTarget
        const focusedChat = button.ownerDocument.activeElement
          ?.closest('[data-native-chat-prompt-editor]')
          ?.closest('[data-native-chat-root]')
        if (event.button === 0 && focusedChat && !focusedChat.contains(button)) {
          focusComposer?.()
        }
      }}
    />
  )
}
