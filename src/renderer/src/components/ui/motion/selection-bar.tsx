import * as React from 'react'

import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { RollingCount } from './rolling-count'

type SelectionBarProps = {
  count: number
  /** Noun after the rolling count; defaults to the translated "selected". */
  label?: React.ReactNode
  onClear?: () => void
  clearLabel?: string
  /** Batch actions, usually a destructive Delete pill. */
  children?: React.ReactNode
  className?: string
  'aria-label'?: string
}

/** Batch-selection pill: rolling count, actions and a quiet Clear. */
function SelectionBar({
  count,
  label,
  onClear,
  clearLabel,
  children,
  className,
  'aria-label': ariaLabel
}: SelectionBarProps): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      role="toolbar"
      data-slot="selection-bar"
      data-motion="selection-bar"
      aria-label={
        ariaLabel ?? t('auto.components.ui.motion.selectionBar.actions', 'Selection actions')
      }
      className={cn(
        'inline-flex min-w-0 items-center gap-1.5 rounded-full border border-floating-border bg-floating-surface px-2.5 py-1 text-xs text-foreground shadow-floating backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-1 duration-[var(--motion-duration-base)] ease-[var(--motion-ease-spring-pop)] motion-reduce:animate-none',
        className
      )}
    >
      <span className="inline-flex min-w-0 items-center gap-1 text-xs font-medium">
        <RollingCount value={count} className="text-xs font-medium" />
        <span className="truncate">
          {label ?? t('auto.components.ui.motion.selectionBar.selected', 'selected')}
        </span>
      </span>
      {children}
      {onClear ? (
        <Button
          type="button"
          variant="ghost-muted"
          size="xs"
          className="h-6 rounded-full px-2"
          onClick={onClear}
        >
          {clearLabel ?? t('auto.components.ui.motion.selectionBar.clear', 'Clear')}
        </Button>
      ) : null}
    </div>
  )
}

type SelectionBarActionProps = Omit<React.ComponentProps<typeof Button>, 'variant' | 'size'> & {
  tone?: 'default' | 'destructive'
}

/** Pill action for SelectionBar; stays focusable while `aria-disabled` and morphs tone in place. */
function SelectionBarAction({
  tone = 'default',
  className,
  onClick,
  ...props
}: SelectionBarActionProps): React.JSX.Element {
  const ariaDisabled = props['aria-disabled'] === true || props['aria-disabled'] === 'true'
  return (
    <Button
      type="button"
      size="xs"
      variant={tone === 'destructive' ? 'destructive' : 'ghost-muted'}
      className={cn(
        'h-6 rounded-full px-2.5 transition-[color,background-color,border-color,box-shadow] duration-[var(--motion-duration-fast)] ease-[var(--motion-ease-out)] motion-reduce:transition-none',
        className
      )}
      onClick={(event) => {
        if (ariaDisabled) {
          event.preventDefault()
          return
        }
        onClick?.(event)
      }}
      {...props}
    />
  )
}

export { SelectionBar, SelectionBarAction }
export type { SelectionBarProps, SelectionBarActionProps }
