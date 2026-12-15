import * as React from 'react'
import * as Slot from 'radix-ui/slot'

import { cn } from '@/lib/class-names'

/**
 * Tactile press feedback: fast ease-out on press, spring-pop on release.
 * Composed into Button's base classes and usable on its own.
 */
export const pressableClasses =
  'transition-[color,background-color,opacity,transform] duration-[var(--motion-duration-base)] ease-[var(--motion-ease-spring-pop)] motion-safe:active:scale-[0.98] active:duration-[var(--motion-duration-fast)] active:ease-[var(--motion-ease-out)] motion-reduce:transition-[color,background-color,opacity]'

type PressableProps = React.ComponentProps<'button'> & {
  asChild?: boolean
}

const Pressable = React.forwardRef<HTMLButtonElement, PressableProps>(function Pressable(
  { className, asChild = false, ...props },
  ref
) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      ref={ref}
      data-slot="pressable"
      data-motion="pressable"
      className={cn(pressableClasses, className)}
      {...props}
    />
  )
})

export { Pressable }
