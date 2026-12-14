import { CircleSlash, GitBranch, ListTree, Loader2, RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

function StateFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div
      data-session-tree-state=""
      className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 px-6 py-8 text-center"
    >
      {children}
    </div>
  )
}

export function SessionTreeLoadingState(): React.JSX.Element {
  const t = useTranslate()
  return (
    <StateFrame>
      <Loader2
        aria-hidden
        className="size-4 animate-spin text-chat-foreground-faint motion-reduce:animate-none"
      />
      <p className="text-xs text-chat-foreground-faint">
        {t('components.native-chat.sessionTree.loading', 'Loading branches…')}
      </p>
    </StateFrame>
  )
}

export function SessionTreeBlockedState({
  tone,
  message
}: {
  tone: 'unsupported' | 'unavailable'
  message: string
}): React.JSX.Element {
  const t = useTranslate()
  const Icon = tone === 'unsupported' ? CircleSlash : GitBranch
  return (
    <StateFrame>
      <Icon aria-hidden className="size-4 text-chat-foreground-faint" />
      <p className="text-sm text-chat-foreground">
        {tone === 'unsupported'
          ? t(
              'components.native-chat.sessionTree.blocked.unsupportedTitle',
              'Session tree unavailable'
            )
          : t('components.native-chat.sessionTree.blocked.unavailableTitle', 'No branches to show')}
      </p>
      <p className="max-w-64 text-xs text-chat-foreground-faint">{message}</p>
    </StateFrame>
  )
}

export function SessionTreeErrorState({
  message,
  onRetry
}: {
  message: string
  onRetry: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <StateFrame>
      <TriangleAlert aria-hidden className="size-4 text-chat-foreground-faint" />
      <p className="text-sm text-chat-foreground">
        {t('components.native-chat.sessionTree.error.title', 'Couldn’t load the session tree')}
      </p>
      <p className="max-w-64 text-xs break-words text-chat-foreground-faint">{message}</p>
      <Button type="button" variant="outline" size="xs" className="mt-1.5" onClick={onRetry}>
        <RefreshCw className="size-3" />
        {t('components.native-chat.sessionTree.error.retry', 'Retry')}
      </Button>
    </StateFrame>
  )
}

export function SessionTreeEmptyState(): React.JSX.Element {
  const t = useTranslate()
  return (
    <StateFrame>
      <ListTree aria-hidden className="size-4 text-chat-foreground-faint" />
      <p className="text-sm text-chat-foreground">
        {t('components.native-chat.sessionTree.empty.title', 'No entries yet')}
      </p>
      <p className="max-w-64 text-xs text-chat-foreground-faint">
        {t(
          'components.native-chat.sessionTree.empty.body',
          'Messages and branch points appear here as the chat grows.'
        )}
      </p>
    </StateFrame>
  )
}

export function SessionTreeRefreshWarning({
  message,
  refreshing,
  onRetry
}: {
  message: string
  refreshing: boolean
  onRetry: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-1.5 border-b border-border bg-chat-canvas px-3 py-1.5 text-2xs text-chat-foreground-faint"
    >
      <TriangleAlert aria-hidden className="size-3 shrink-0" />
      <span className="min-w-0 flex-1 truncate" title={message}>
        {t('components.native-chat.sessionTree.refresh.failed', 'Refresh failed: {{message}}', {
          message
        })}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={t('components.native-chat.sessionTree.error.retry', 'Retry')}
        disabled={refreshing}
        onClick={onRetry}
      >
        <RefreshCw
          className={refreshing ? 'size-3 animate-spin motion-reduce:animate-none' : 'size-3'}
        />
      </Button>
    </div>
  )
}
