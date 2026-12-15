import { Command } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'

/** Leading `!` turns the draft into a shell command; this chip announces it before Enter runs it. */
export function NativeChatShellPill(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="mb-1 flex items-center gap-2 px-1 pt-0.5">
      <span
        data-native-chat-shell-pill=""
        data-native-chat-shell-mode="command"
        className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-1.5 py-0.5 text-2xs font-medium text-muted-foreground"
      >
        <Command aria-hidden className="size-3" />
        {t('components.native-chat.composer.shellPill', 'Shell')}
      </span>
      <span className="min-w-0 truncate text-2xs text-muted-foreground">
        {t(
          'components.native-chat.composer.shellHint',
          'Runs in the workspace shell, never sent to Pi'
        )}
      </span>
    </div>
  )
}
