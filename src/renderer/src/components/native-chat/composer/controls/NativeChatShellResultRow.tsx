import { Terminal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatShellExecution } from '../../../../../../shared/native-chat/input/commands/native-chat-shell-run'

/** A local shell result: command, streamed/final output and exit status, kept out of the transcript. */
export function NativeChatShellResultRow({
  result,
  running,
  onDismiss
}: {
  result: NativeChatShellExecution
  running: boolean
  onDismiss: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const failed = !running && !result.ok
  return (
    <div
      data-native-chat-shell-result=""
      data-shell-exit={result.exitCode ?? 'none'}
      data-shell-ok={failed ? 'false' : 'true'}
      className="mb-1.5 overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs"
    >
      <div className="flex items-center gap-2 border-b border-border px-2.5 py-1.5">
        <Terminal aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
          !{result.command}
        </code>
        <span
          className={cn(
            'shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-2xs tabular-nums',
            failed ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'
          )}
        >
          {running
            ? t('components.native-chat.composer.shellRunning', 'running…')
            : result.exitCode !== null
              ? t('components.native-chat.composer.shellExit', 'exit {{code}}', {
                  code: result.exitCode
                })
              : failed
                ? t('components.native-chat.composer.shellFailedBadge', 'failed')
                : t('components.native-chat.composer.shellDone', 'done')}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t('components.native-chat.composer.shellDismiss', 'Dismiss shell output')}
          onClick={onDismiss}
        >
          <X className="size-3" />
        </Button>
      </div>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words bg-background/40 px-2.5 py-2 font-mono text-xs text-foreground scrollbar-sleek">
        {result.output ||
          result.error ||
          (running ? '' : t('components.native-chat.composer.shellEmpty', '(no output)'))}
      </pre>
      {result.output && result.error ? (
        <p
          role="alert"
          className="border-t border-border px-2.5 py-1.5 font-mono text-2xs text-destructive"
        >
          {result.error}
        </p>
      ) : null}
    </div>
  )
}
