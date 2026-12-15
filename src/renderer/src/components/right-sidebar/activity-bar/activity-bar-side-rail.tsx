import { useRef, type ReactNode } from 'react'
import { SlidingIndicator } from '@/components/ui/motion'

export function ActivityBarSideRail({
  activeId,
  itemCount,
  children
}: {
  activeId: string | undefined
  itemCount: number
  children: ReactNode
}): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const activeSelector = activeId
    ? `[data-activity-item-id="${activeId.replace(/["\\]/g, '\\$&')}"]`
    : undefined
  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center w-10 min-w-[40px] bg-app-canvas side-activity-bar-windows-inset"
    >
      <SlidingIndicator
        containerRef={containerRef}
        axis="vertical"
        variant="rail-mark"
        activeKey={`${activeId ?? ''}:${itemCount}`}
        activeSelector={activeSelector}
      />
      {children}
    </div>
  )
}
