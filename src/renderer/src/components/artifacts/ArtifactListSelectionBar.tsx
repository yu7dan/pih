import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { RollingCount, useMotionTier } from '@/components/ui/motion'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'

/** The toolbar's left side while rows are checked: count, the bulk action, and the way back out. */
export function ArtifactListSelectionBar({
  ref,
  count,
  deleteDisabled,
  onDelete,
  onClear
}: {
  ref?: React.Ref<HTMLDivElement>
  count: number
  deleteDisabled: boolean
  onDelete: () => void
  onClear: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const motionOn = useMotionTier() !== 'off'
  return (
    <div
      ref={ref}
      className={cn(
        'flex min-w-0 items-center gap-1.5',
        motionOn &&
          'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1 motion-safe:duration-[var(--motion-duration-base)] motion-safe:ease-[var(--motion-ease-spring-pop)] motion-reduce:animate-none'
      )}
    >
      <span className="me-1 flex shrink-0 items-center gap-1 text-xs font-medium">
        <span className="sr-only">
          {t('auto.components.artifacts.ArtifactListSelectionBar.selected', '{{count}} selected', {
            count,
            defaultValue_one: '{{count}} selected'
          })}
        </span>
        <span aria-hidden="true" className="inline-flex items-baseline gap-1">
          <RollingCount value={count} />
          <span>
            {t('auto.components.artifacts.ArtifactListSelectionBar.selectedSuffix', 'selected')}
          </span>
        </span>
      </span>
      {/* Why aria-disabled, not disabled: the pressed Delete keeps focus while its batch runs. */}
      <Button
        type="button"
        variant="outline"
        size="toolbar"
        // No hover while disabled, the same as the shared Button's `disabled` look; keyboard focus stays.
        className="aria-disabled:pointer-events-none motion-safe:transition-[color,background-color,border-color,transform] motion-safe:duration-150 motion-safe:active:scale-[0.97] motion-reduce:transition-none"
        aria-disabled={deleteDisabled || undefined}
        aria-busy={deleteDisabled || undefined}
        onClick={() => {
          if (!deleteDisabled) {
            onDelete()
          }
        }}
      >
        {/* A spinner, not only the dimming, so a running delete never reads as Delete being unavailable. */}
        {deleteDisabled ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Trash2 className="size-3.5" />
        )}
        {t('auto.components.artifacts.ArtifactListSelectionBar.delete', 'Delete')}
      </Button>
      <Button type="button" variant="ghost-muted" size="toolbar" onClick={onClear}>
        {t('auto.components.artifacts.ArtifactListSelectionBar.clear', 'Clear')}
      </Button>
    </div>
  )
}
