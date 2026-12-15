import type { CSSProperties } from 'react'
import { cn } from '@/lib/class-names'

type CountStyle = CSSProperties & { '--activity-count': number }

/**
 * Seam: Packet B's `ui/motion/rolling-count` owns the primitive. Until it merges, reuse the shared
 * `activity-count-tween` property so counts roll with the same reduced-motion-safe easing.
 */
export function ShellRollingCount({
  value,
  className
}: {
  value: number
  className?: string
}): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn('activity-count-tween tabular-nums', className)}
      style={{ '--activity-count': value } as CountStyle}
    />
  )
}
