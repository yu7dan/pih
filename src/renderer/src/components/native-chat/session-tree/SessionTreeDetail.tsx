import { useState } from 'react'
import { Bookmark, GitBranch, GitFork, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMotionTier } from '@/components/ui/motion'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { SessionTreeNodeIcon } from './SessionTreeNodeIcon'
import { SessionTreeLabelEditor } from './SessionTreeLabelEditor'
import { SessionTreeRewindAction } from './SessionTreeRewindAction'
import { sessionTreeKindLabel, sessionTreeUnsupportedActionHint } from './session-tree-copy'
import type {
  SessionTreeActionKind,
  SessionTreeActionOutcome,
  SessionTreeActions,
  SessionTreeGraph,
  SessionTreeRow,
  SessionTreeSource
} from './session-tree-types'

type Feedback = { tone: 'ok' | 'error'; text: string }

function formatTimestamp(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function shortText(text: string, max = 42): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

/** Selected-entry inspector: relation to the active leaf, metadata, and tree actions. */
export function SessionTreeDetail({
  row,
  graph,
  actions,
  pendingAction,
  onSelectLeaf,
  onFork,
  onRewind,
  onSetLabel
}: {
  row: SessionTreeRow
  graph: SessionTreeGraph
  actions: SessionTreeActions
  pendingAction: SessionTreeSource['pendingAction']
  onSelectLeaf: (entryId: string) => Promise<SessionTreeActionOutcome>
  onFork: (entryId: string) => Promise<SessionTreeActionOutcome>
  onRewind: (entryId: string) => Promise<SessionTreeActionOutcome>
  onSetLabel: (entryId: string, label: string | null) => Promise<SessionTreeActionOutcome>
}): React.JSX.Element {
  const t = useTranslate()
  // Each selection remounts this inspector (keyed by row id), revealing the new entry on a spring.
  const motionOn = useMotionTier() !== 'off'
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const anyPending = pendingAction !== null
  const busyKind: SessionTreeActionKind | null =
    pendingAction?.entryId === row.id ? pendingAction.kind : null
  const kindLabel = sessionTreeKindLabel(row.kind)
  const run = async (
    action: () => Promise<SessionTreeActionOutcome>,
    successText: string
  ): Promise<boolean> => {
    setFeedback(null)
    const outcome = await action()
    if (!outcome.ok) {
      setFeedback({ tone: 'error', text: outcome.message })
      return false
    }
    if (!outcome.cancelled) {
      setFeedback({ tone: 'ok', text: outcome.message ?? successText })
    }
    return true
  }

  const relation = ((): string => {
    const leafId = graph.leafId
    if (leafId === null) {
      return t('components.native-chat.sessionTree.compare.noLeaf', 'No active leaf')
    }
    if (row.id === leafId) {
      return t('components.native-chat.sessionTree.compare.leaf', 'Current branch tip')
    }
    if (row.isActive) {
      const behind = graph.activePath.length - graph.activePath.indexOf(row.id) - 1
      return t(
        'components.native-chat.sessionTree.compare.active',
        'On the active branch · {{count}} entries before the tip',
        { count: behind }
      )
    }
    const compare = graph.compare(row.id, leafId)
    const ancestor = compare.commonAncestorId ? graph.byId.get(compare.commonAncestorId) : undefined
    const ancestorText = ancestor
      ? (ancestor.label ?? (ancestor.preview || sessionTreeKindLabel(ancestor.kind)))
      : t('components.native-chat.sessionTree.compare.root', 'the start')
    return t(
      'components.native-chat.sessionTree.compare.side',
      'Side branch from “{{entry}}” · {{mine}} entries here vs {{active}} on the active branch',
      {
        entry: shortText(ancestorText),
        mine: compare.distanceFromA,
        active: compare.distanceFromB
      }
    )
  })()

  const hints = new Set<string>()
  if (!actions.fork) {
    hints.add(sessionTreeUnsupportedActionHint('fork'))
  }
  if (!actions.setLabel) {
    hints.add(sessionTreeUnsupportedActionHint('setLabel'))
  }
  if (!actions.selectLeaf && row.childCount === 0 && row.id !== graph.leafId) {
    hints.add(sessionTreeUnsupportedActionHint('selectLeaf'))
  }
  if (!actions.rewind && row.isActive && row.id !== graph.leafId) {
    hints.add(sessionTreeUnsupportedActionHint('rewind'))
  }

  const meta: [string, string][] = []
  if (row.timestamp) {
    meta.push([
      t('components.native-chat.sessionTree.meta.time', 'Time'),
      formatTimestamp(row.timestamp)
    ])
  }
  if (row.model) {
    meta.push([t('components.native-chat.sessionTree.meta.model', 'Model'), row.model])
  }
  if (row.thinkingLevel) {
    meta.push([
      t('components.native-chat.sessionTree.meta.thinking', 'Thinking'),
      row.thinkingLevel
    ])
  }
  if (row.tokens > 0) {
    meta.push([
      t('components.native-chat.sessionTree.meta.tokens', 'Tokens'),
      row.tokens.toLocaleString()
    ])
  }
  if (row.costUsd > 0) {
    meta.push([
      t('components.native-chat.sessionTree.meta.cost', 'Cost'),
      `$${row.costUsd.toFixed(4)}`
    ])
  }
  if (row.childCount > 0) {
    meta.push([
      t('components.native-chat.sessionTree.meta.children', 'Children'),
      String(row.childCount)
    ])
  }

  const canSwitch = row.childCount === 0 && row.id !== graph.leafId
  const canRewind = row.isActive && row.id !== graph.leafId
  const bookmarkLabel = t('components.native-chat.sessionTree.bookmark.default', 'Bookmark')

  return (
    <div
      data-session-tree-detail=""
      className={cn(
        'scrollbar-sleek max-h-[45%] shrink-0 overflow-y-auto border-t border-border px-3 py-2.5',
        motionOn &&
          'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[var(--motion-duration-base)] motion-safe:ease-[var(--motion-ease-spring-pop)] motion-reduce:animate-none'
      )}
    >
      <div className="flex items-center gap-1.5 text-2xs text-chat-foreground-faint">
        <SessionTreeNodeIcon kind={row.kind} className="opacity-100" />
        <span className="font-medium">{kindLabel}</span>
      </div>
      <p className="scrollbar-sleek mt-1 max-h-24 overflow-y-auto text-sm break-words text-chat-foreground [overflow-wrap:anywhere]">
        {row.preview || kindLabel}
      </p>
      <p className="mt-1 text-2xs text-chat-foreground-faint">{relation}</p>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {canSwitch ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={anyPending || !actions.selectLeaf}
            onClick={() =>
              void run(
                () => onSelectLeaf(row.id),
                t('components.native-chat.sessionTree.action.switched', 'Switched branch')
              )
            }
          >
            {busyKind === 'selectLeaf' ? (
              <Loader2 aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />
            ) : (
              <GitBranch className="size-3" />
            )}
            {t('components.native-chat.sessionTree.action.switch', 'Switch to this branch')}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={anyPending || !actions.fork}
          onClick={() =>
            void run(
              () => onFork(row.id),
              t('components.native-chat.sessionTree.action.forked', 'Forked from this entry')
            )
          }
        >
          {busyKind === 'fork' ? (
            <Loader2 aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />
          ) : (
            <GitFork className="size-3" />
          )}
          {t('components.native-chat.sessionTree.action.fork', 'Fork from here')}
        </Button>
        {canRewind ? (
          <SessionTreeRewindAction
            disabled={anyPending || !actions.rewind}
            pending={busyKind === 'rewind'}
            onRewind={() =>
              run(
                () => onRewind(row.id),
                t('components.native-chat.sessionTree.action.rewound', 'Rewound to this entry')
              )
            }
          />
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="icon-xs"
          aria-pressed={row.label !== null}
          aria-label={
            row.label
              ? t('components.native-chat.sessionTree.bookmark.remove', 'Remove bookmark')
              : t('components.native-chat.sessionTree.bookmark.add', 'Bookmark this entry')
          }
          title={
            row.label
              ? t('components.native-chat.sessionTree.bookmark.remove', 'Remove bookmark')
              : t('components.native-chat.sessionTree.bookmark.add', 'Bookmark this entry')
          }
          disabled={anyPending || !actions.setLabel}
          onClick={() =>
            void run(
              () => onSetLabel(row.id, row.label ? null : bookmarkLabel),
              row.label
                ? t('components.native-chat.sessionTree.action.labelCleared', 'Label cleared')
                : t('components.native-chat.sessionTree.action.labelSaved', 'Label saved')
            )
          }
        >
          <Bookmark className={cn('size-3', row.label && 'fill-current')} />
        </Button>
        <SessionTreeLabelEditor
          label={row.label}
          disabled={anyPending || !actions.setLabel}
          pending={busyKind === 'setLabel'}
          onSave={(label) =>
            run(
              () => onSetLabel(row.id, label),
              label
                ? t('components.native-chat.sessionTree.action.labelSaved', 'Label saved')
                : t('components.native-chat.sessionTree.action.labelCleared', 'Label cleared')
            )
          }
        />
      </div>

      {hints.size > 0 ? (
        <ul className="mt-1.5 space-y-0.5 text-2xs text-chat-foreground-faint">
          {[...hints].map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ul>
      ) : null}

      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className={cn(
            'mt-1.5 text-2xs',
            feedback.tone === 'error' ? 'text-destructive' : 'text-chat-foreground-faint'
          )}
        >
          {feedback.text}
        </p>
      ) : null}

      {meta.length > 0 ? (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-2xs">
          {meta.map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="text-chat-foreground-faint">{key}</dt>
              <dd className="min-w-0 truncate text-chat-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <p className="mt-1.5 truncate font-mono text-3xs text-chat-foreground-faint" title={row.id}>
        {row.id}
      </p>
    </div>
  )
}
