import { AlertCircle, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { NativeChatExtensionUiStatusSlot } from '../../../../../shared/native-chat/extension-ui'

export function NativeChatExtensionUiStatusRail({
  statusSlots,
  className
}: {
  statusSlots: readonly NativeChatExtensionUiStatusSlot[]
  className?: string
}): React.JSX.Element | null {
  if (statusSlots.length === 0) {
    return null
  }
  return (
    <div
      data-native-chat-extension-status-rail=""
      role="status"
      aria-live="polite"
      className={cn('relative shrink-0 bg-chat-pane px-3 pb-2 sm:px-4', className)}
    >
      <ul className="mx-auto flex w-full max-w-(--chat-content-max-width) flex-wrap items-center gap-x-3 gap-y-0.5 text-2xs text-chat-foreground-faint">
        {statusSlots.map((slot) => (
          <li
            key={slot.key}
            data-extension-status-key={slot.key}
            data-extension-status-severity={slot.severity}
            title={slot.key}
            className={cn(
              'flex min-w-0 items-center gap-1',
              slot.severity === 'warning' && 'text-chat-warning',
              slot.severity === 'error' && 'text-destructive'
            )}
          >
            {slot.severity === 'warning' ? (
              <AlertTriangle aria-hidden className="size-3 shrink-0" />
            ) : slot.severity === 'error' ? (
              <AlertCircle aria-hidden className="size-3 shrink-0" />
            ) : null}
            <span className="truncate">{slot.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
