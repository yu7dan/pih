import { useEffect, useId, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleStop,
  Command,
  Copy,
  Loader2,
  SquareTerminal,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  formatNativeChatShellDuration,
  resolveNativeChatShellCardState,
  shellCardCopyText,
  shellCardDurationMs,
  type NativeChatShellCardCopyTarget
} from './native-chat-shell-card-state'
import './native-chat-shell-card.css'

export type NativeChatShellCardProps = {
  command: string
  output?: string
  error?: string
  exitCode?: number | null
  ok?: boolean
  running?: boolean
  cancelled?: boolean
  startedAt?: number | null
  finishedAt?: number | null
  durationMs?: number | null
  onCancel?: () => void
  /** Terminal seam: P6 wires its Open/Switch terminal action here. */
  onOpenTerminal?: () => void
  terminalAction?: 'open' | 'switch'
  onDismiss?: () => void
  defaultExpanded?: boolean
  className?: string
}

/** Shared structured Shell command card: command, live/final log, status, duration and actions. */
export function NativeChatShellCard({
  command,
  output = '',
  error,
  exitCode = null,
  ok = true,
  running = false,
  cancelled = false,
  startedAt,
  finishedAt,
  durationMs,
  onCancel,
  onOpenTerminal,
  terminalAction = 'open',
  onDismiss,
  defaultExpanded = true,
  className
}: NativeChatShellCardProps): React.JSX.Element {
  const t = useTranslate()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [copied, setCopied] = useState<NativeChatShellCardCopyTarget | null>(null)
  const resetTimer = useRef<number | null>(null)
  const logId = useId()
  const [now, setNow] = useState(() => Date.now())
  const state = resolveNativeChatShellCardState({ running, cancelled, ok, exitCode })

  useEffect(() => {
    if (!running || !startedAt) {
      return
    }
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [running, startedAt])

  useEffect(() => {
    return () => {
      if (resetTimer.current !== null) {
        window.clearTimeout(resetTimer.current)
      }
    }
  }, [])

  const duration = formatNativeChatShellDuration(
    shellCardDurationMs({ startedAt, finishedAt, durationMs, running, now })
  )
  const hasError = Boolean(error)
  const hasLog = Boolean(output || error)
  const copyText = (target: NativeChatShellCardCopyTarget): string =>
    shellCardCopyText(target, { command, output, ...(error ? { error } : {}) })
  const copy = (target: NativeChatShellCardCopyTarget): void => {
    const text = copyText(target)
    if (!text) {
      return
    }
    const writeClipboard = window.api?.ui?.writeClipboardText
    if (!writeClipboard) {
      return
    }
    void Promise.resolve(writeClipboard(text))
      .then(() => {
        setCopied(target)
        if (resetTimer.current !== null) {
          window.clearTimeout(resetTimer.current)
        }
        resetTimer.current = window.setTimeout(() => {
          resetTimer.current = null
          setCopied(null)
        }, 1500)
      })
      .catch(() => {})
  }
  const statusLabel = state.running
    ? t('components.native-chat.composer.shellRunning', 'running…')
    : state.cancelled
      ? t('components.native-chat.composer.shellCancelled', 'cancelled')
      : exitCode !== null
        ? t('components.native-chat.composer.shellExit', 'exit {{code}}', { code: exitCode })
        : state.failed
          ? t('components.native-chat.composer.shellFailedBadge', 'failed')
          : t('components.native-chat.composer.shellDone', 'done')
  const shellLabel = t('components.native-chat.composer.shellPill', 'Shell')
  const terminalLabel =
    terminalAction === 'switch'
      ? t('components.native-chat.composer.shellSwitchToTerminal', 'Switch to terminal')
      : t('components.native-chat.composer.shellOpenInTerminal', 'Open in terminal')
  const copyCommandLabel =
    copied === 'command'
      ? t('components.native-chat.copyMessage.copied', 'Copied')
      : t('components.native-chat.composer.shellCopyCommand', 'Copy shell command')
  const copyLogLabel =
    copied === 'log'
      ? t('components.native-chat.copyMessage.copied', 'Copied')
      : t('components.native-chat.composer.shellCopyOutput', 'Copy output')
  const collapseLabel = expanded
    ? t('components.native-chat.composer.shellHideOutput', 'Hide output')
    : t('components.native-chat.composer.shellShowOutput', 'Show output')

  return (
    <section
      data-native-chat-shell-result=""
      data-native-chat-shell-card=""
      data-shell-status={state.status}
      data-shell-exit={exitCode ?? 'none'}
      data-shell-ok={state.failed ? 'false' : 'true'}
      aria-label={t('components.native-chat.composer.shellCardLabel', 'Shell command')}
      className={cn(
        'nc-shell-card pih-rim pih-light-edge relative mb-1.5 overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-b border-border px-2.5 py-1.5">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-muted px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">
          <Command aria-hidden className="size-3" />
          {shellLabel}
        </span>
        <code
          className="min-w-0 flex-1 basis-24 truncate font-mono text-xs text-foreground"
          title={command}
        >
          {command}
        </code>
        <span
          data-shell-status-badge=""
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-2xs tabular-nums',
            state.failed
              ? 'bg-destructive/10 text-destructive'
              : state.cancelled
                ? 'bg-muted text-muted-foreground'
                : 'bg-muted text-muted-foreground'
          )}
        >
          {state.running ? (
            <Loader2 aria-hidden className="nc-shell-card-live-dot size-2.5" />
          ) : null}
          {statusLabel}
        </span>
        {duration ? (
          <span
            data-shell-duration=""
            className="shrink-0 font-mono text-2xs tabular-nums text-muted-foreground"
          >
            {duration}
          </span>
        ) : null}
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={copyCommandLabel}
            title={copyCommandLabel}
            onClick={() => copy('command')}
          >
            {copied === 'command' ? <Check className="size-3" /> : <Copy className="size-3" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={collapseLabel}
            aria-expanded={expanded}
            aria-controls={logId}
            title={collapseLabel}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
          </Button>
          {state.running && onCancel ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t('components.native-chat.composer.shellCancel', 'Cancel command')}
              title={t('components.native-chat.composer.shellCancel', 'Cancel command')}
              onClick={onCancel}
            >
              <CircleStop className="size-3" />
            </Button>
          ) : !state.running && onDismiss ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t('components.native-chat.composer.shellDismiss', 'Dismiss shell output')}
              title={t('components.native-chat.composer.shellDismiss', 'Dismiss shell output')}
              onClick={onDismiss}
            >
              <X className="size-3" />
            </Button>
          ) : null}
        </div>
      </div>
      {expanded ? (
        <div id={logId} className="nc-shell-card-log bg-background/40">
          {output ? (
            <pre className="scrollbar-sleek max-h-48 overflow-auto whitespace-pre-wrap break-words px-2.5 py-2 font-mono text-xs text-foreground">
              {output}
            </pre>
          ) : null}
          {hasError ? (
            <p
              role="alert"
              className={cn(
                'whitespace-pre-wrap break-words px-2.5 py-2 font-mono text-2xs text-destructive',
                output && 'border-t border-border'
              )}
            >
              {error}
            </p>
          ) : null}
          {!hasLog ? (
            <pre className="scrollbar-sleek px-2.5 py-2 font-mono text-xs text-muted-foreground">
              {state.running
                ? t('components.native-chat.composer.shellWaiting', 'Waiting for output…')
                : t('components.native-chat.composer.shellEmpty', '(no output)')}
            </pre>
          ) : null}
        </div>
      ) : null}
      {onOpenTerminal || (hasLog && !state.running) ? (
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border px-2.5 py-1.5">
          {hasLog ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-label={copyLogLabel}
              onClick={() => copy('log')}
            >
              {copied === 'log' ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copyLogLabel}
            </Button>
          ) : (
            <span />
          )}
          {onOpenTerminal ? (
            <Button type="button" variant="outline" size="xs" onClick={onOpenTerminal}>
              <SquareTerminal className="size-3" />
              {terminalLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
