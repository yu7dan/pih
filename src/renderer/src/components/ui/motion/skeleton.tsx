import * as React from 'react'

import { cn } from '@/lib/class-names'

type SkeletonProps = React.ComponentProps<'span'>

/** A single neutral loading placeholder with the shared compositor-only shimmer. */
function Skeleton({ className, ...props }: SkeletonProps): React.JSX.Element {
  return (
    <span
      data-slot="skeleton"
      data-motion="skeleton"
      aria-hidden="true"
      className={cn(
        'motion-skeleton block rounded-md bg-muted motion-reduce:animate-none',
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
export type { SkeletonProps }
