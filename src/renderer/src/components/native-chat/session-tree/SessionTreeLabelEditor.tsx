import { useEffect, useId, useState } from 'react'
import { Bookmark, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

const MAX_LABEL_LENGTH = 200

/** Inline popover for a Pi entry label/bookmark; empty input clears the label. */
export function SessionTreeLabelEditor({
  label,
  disabled,
  pending,
  onSave
}: {
  label: string | null
  disabled: boolean
  pending: boolean
  /** Resolves true when the label was applied, so the popover closes. */
  onSave: (label: string | null) => Promise<boolean>
}): React.JSX.Element {
  const t = useTranslate()
  const inputId = useId()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(label ?? '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setDraft(label ?? '')
    }
  }, [label, open])

  const trimmed = draft.trim()
  const normalized = trimmed.length > 0 ? trimmed : null
  const unchanged = normalized === label
  const save = async (value: string | null): Promise<void> => {
    if (saving || pending) {
      return
    }
    setSaving(true)
    try {
      if (await onSave(value)) {
        setOpen(false)
      }
    } finally {
      setSaving(false)
    }
  }
  const busy = saving || pending
  const triggerLabel = label
    ? t('components.native-chat.sessionTree.label.edit', 'Edit label: {{label}}', { label })
    : t('components.native-chat.sessionTree.label.add', 'Add label or bookmark')

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={disabled}
          aria-label={triggerLabel}
          title={triggerLabel}
        >
          <Bookmark className={cn('size-3', label && 'fill-current')} />
          <span className="max-w-28 truncate">
            {label ?? t('components.native-chat.sessionTree.label.button', 'Label')}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" sideOffset={6} className="w-64 p-2.5">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void save(normalized)
          }}
        >
          <label className="text-2xs text-muted-foreground" htmlFor={inputId}>
            {t('components.native-chat.sessionTree.label.heading', 'Label or bookmark')}
          </label>
          <Input
            id={inputId}
            autoFocus
            value={draft}
            maxLength={MAX_LABEL_LENGTH}
            disabled={busy}
            placeholder={t(
              'components.native-chat.sessionTree.label.placeholder',
              'e.g. before refactor'
            )}
            className="mt-1.5 h-8 text-xs"
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="mt-2.5 flex items-center justify-between gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={busy || label === null}
              onClick={() => void save(null)}
            >
              {t('components.native-chat.sessionTree.label.clear', 'Clear')}
            </Button>
            <Button type="submit" variant="default" size="xs" disabled={busy || unchanged}>
              {busy ? (
                <Loader2 aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />
              ) : null}
              {t('components.native-chat.sessionTree.label.save', 'Save')}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
