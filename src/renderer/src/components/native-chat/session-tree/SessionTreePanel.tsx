import { useEffect, useState } from 'react'
import { cn } from '@/lib/class-names'
import { ListTree, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { SessionTreeDetail } from './SessionTreeDetail'
import { SessionTreeList } from './SessionTreeList'
import {
  SessionTreeBlockedState,
  SessionTreeEmptyState,
  SessionTreeErrorState,
  SessionTreeLoadingState,
  SessionTreeRefreshWarning
} from './SessionTreeStatusViews'
import type { SessionTreeSource } from './session-tree-types'

/** Pi session tree panel: branch list, selection inspector and tree actions. */
export function SessionTreePanel({
  source,
  onClose,
  variant = 'drawer',
  className
}: {
  source: SessionTreeSource
  onClose?: () => void
  variant?: 'drawer' | 'sidebar'
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  const graph = source.graph
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    if (!graph) {
      setSelectedId(null)
      return
    }
    setSelectedId((previous) => {
      if (previous !== null && graph.byId.has(previous)) {
        return previous
      }
      return graph.leafId ?? graph.rows[0]?.id ?? null
    })
  }, [graph])

  const selectedRow = selectedId !== null && graph ? (graph.byId.get(selectedId) ?? null) : null
  const canRefresh = source.status === 'ready' || source.status === 'error'
  const summary =
    graph && source.status === 'ready'
      ? [
          t(
            'components.native-chat.sessionTree.summary.entries',
            '{{active}} on branch · {{total}} entries',
            { active: graph.activePath.length, total: graph.stats.entryCount }
          ),
          graph.stats.branchCount > 1
            ? t('components.native-chat.sessionTree.summary.branches', '{{count}} branches', {
                count: graph.stats.branchCount
              })
            : null
        ]
          .filter(Boolean)
          .join(' · ')
      : null
  const refreshLabel = t('components.native-chat.sessionTree.refreshAction', 'Refresh session tree')
  const closeLabel = t('components.native-chat.sessionTree.close', 'Close session tree')

  return (
    <div
      data-session-tree-panel=""
      data-native-chat-typing-redirect-ignore="true"
      data-session-tree-variant={variant}
      className={cn(
        'flex h-full min-h-0 flex-col text-chat-foreground',
        variant === 'drawer' ? 'bg-chat-sheet' : 'bg-transparent',
        className
      )}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.stopPropagation()
          onClose?.()
        }
      }}
    >
      <header className="pih-light-edge relative flex shrink-0 items-center gap-1.5 border-b border-border px-3 py-2">
        <ListTree aria-hidden className="size-3.5 shrink-0 text-chat-foreground-faint" />
        <h2 className="shrink-0 text-xs font-medium text-chat-foreground">
          {t('components.native-chat.sessionTree.title', 'Session tree')}
        </h2>
        {summary ? (
          <span className="min-w-0 truncate text-2xs text-chat-foreground-faint">{summary}</span>
        ) : null}
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={refreshLabel}
            title={refreshLabel}
            disabled={!canRefresh || source.refreshing}
            onClick={source.refresh}
          >
            <RefreshCw
              aria-hidden
              className={cn(
                'size-3.5',
                source.refreshing && 'animate-spin motion-reduce:animate-none'
              )}
            />
          </Button>
          {onClose ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={onClose}
            >
              <X aria-hidden className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </header>

      {source.status === 'idle' || source.status === 'loading' ? <SessionTreeLoadingState /> : null}
      {source.status === 'unsupported' ? (
        <SessionTreeBlockedState
          tone="unsupported"
          message={
            source.unavailableReason ??
            source.error ??
            t(
              'components.native-chat.sessionTree.unsupportedNotice',
              'This Pi version does not expose the session tree. Update Pi to browse branches.'
            )
          }
        />
      ) : null}
      {source.status === 'unavailable' ? (
        <SessionTreeBlockedState
          tone="unavailable"
          message={
            source.unavailableReason ??
            source.error ??
            t(
              'components.native-chat.sessionTree.unavailable',
              'The session tree is not available for this chat.'
            )
          }
        />
      ) : null}
      {source.status === 'error' ? (
        <SessionTreeErrorState
          message={
            source.error ??
            t(
              'components.native-chat.sessionTree.error.message',
              'The session tree did not answer.'
            )
          }
          onRetry={source.refresh}
        />
      ) : null}
      {source.status === 'ready' && graph ? (
        <>
          {source.error ? (
            <SessionTreeRefreshWarning
              message={source.error}
              refreshing={source.refreshing}
              onRetry={source.refresh}
            />
          ) : null}
          {graph.rows.length === 0 ? (
            <SessionTreeEmptyState />
          ) : (
            <>
              <SessionTreeList
                graph={graph}
                selectedId={selectedId}
                pendingEntryId={source.pendingAction?.entryId ?? null}
                onSelect={setSelectedId}
              />
              {selectedRow ? (
                <SessionTreeDetail
                  key={selectedRow.id}
                  row={selectedRow}
                  graph={graph}
                  actions={source.actions}
                  pendingAction={source.pendingAction}
                  onSelectLeaf={source.selectLeaf}
                  onFork={source.fork}
                  onRewind={source.rewind}
                  onSetLabel={source.setLabel}
                />
              ) : null}
            </>
          )}
        </>
      ) : null}
    </div>
  )
}
