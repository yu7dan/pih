import { useState } from 'react'
import { Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate } from '@/i18n/use-translate'

/** Rewind confirmation: later entries leave the active branch but stay in the tree. */
export function SessionTreeRewindAction({
  disabled,
  pending,
  onRewind
}: {
  disabled: boolean
  pending: boolean
  onRewind: () => Promise<unknown>
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const label = t('components.native-chat.sessionTree.action.rewind', 'Rewind to here')
  const confirm = async (): Promise<void> => {
    if (confirming || pending) {
      return
    }
    setConfirming(true)
    try {
      await onRewind()
      setOpen(false)
    } finally {
      setConfirming(false)
    }
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="xs" disabled={disabled} title={label}>
          {pending ? (
            <Loader2 aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />
          ) : (
            <RotateCcw className="size-3" />
          )}
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" sideOffset={6} className="w-64 p-2.5">
        <p className="text-xs font-medium text-popover-foreground">
          {t('components.native-chat.sessionTree.rewind.title', 'Rewind to this entry?')}
        </p>
        <p className="mt-1 text-2xs text-muted-foreground">
          {t(
            'components.native-chat.sessionTree.rewind.description',
            'Entries after this point leave the active branch. They stay in the tree and can be visited again.'
          )}
        </p>
        <div className="mt-2.5 flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={confirming}
            onClick={() => setOpen(false)}
          >
            {t('components.native-chat.sessionTree.rewind.cancel', 'Cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="xs"
            disabled={confirming || pending}
            onClick={() => void confirm()}
          >
            {confirming || pending ? (
              <Loader2 aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />
            ) : null}
            {t('components.native-chat.sessionTree.rewind.confirm', 'Rewind')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
