import { Bookmark, ChevronRight, Loader2 } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { SessionTreeNodeIcon } from './SessionTreeNodeIcon'
import { sessionTreeKindLabel } from './session-tree-copy'
import { RollingCount } from '@/components/agent/motion/rolling-count'
import type { SessionTreeRow as SessionTreeRowModel } from './session-tree-types'

export function SessionTreeRow({
  row,
  expanded,
  selected,
  tabbable,
  pending,
  onSelect,
  onToggle
}: {
  row: SessionTreeRowModel
  expanded: boolean
  selected: boolean
  tabbable: boolean
  pending: boolean
  onSelect: (id: string) => void
  onToggle: (id: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const kindLabel = sessionTreeKindLabel(row.kind)
  const text = row.preview || kindLabel
  const ariaLabel = row.label
    ? t('components.native-chat.sessionTree.row.labeled', '{{kind}}, {{label}}: {{text}}', {
        kind: kindLabel,
        label: row.label,
        text
      })
    : t('components.native-chat.sessionTree.row.plain', '{{kind}}: {{text}}', {
        kind: kindLabel,
        text
      })
  return (
    <div
      role="treeitem"
      aria-level={row.depth + 1}
      aria-label={ariaLabel}
      aria-selected={selected}
      aria-expanded={row.hasChildren ? expanded : undefined}
      aria-current={row.isLeaf ? 'true' : undefined}
      tabIndex={tabbable ? 0 : -1}
      data-session-tree-row=""
      data-row-id={row.id}
      data-active-leaf={row.isLeaf ? '' : undefined}
      data-active={row.isActive ? '' : undefined}
      data-selected={selected ? '' : undefined}
      className={cn(
        'group flex min-h-7 cursor-pointer items-center gap-1 rounded-md py-0.5 pr-2 text-sm outline-none transition-[color,background-color,transform] duration-[var(--motion-duration-fast,120ms)] ease-[var(--motion-ease-out,cubic-bezier(0.22,1,0.36,1))] motion-safe:active:scale-[0.995] motion-safe:animate-in motion-safe:fade-in-0 motion-reduce:transition-none motion-reduce:animate-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected
          ? 'bg-accent text-chat-foreground-strong'
          : row.isLeaf
            ? 'text-chat-foreground-strong hover:bg-accent/20'
            : row.isActive
              ? 'text-chat-foreground hover:bg-accent/20'
              : 'text-chat-foreground-faint hover:bg-accent/20'
      )}
      onClick={() => onSelect(row.id)}
      onDoubleClick={() => {
        if (row.hasChildren) {
          onToggle(row.id)
        }
      }}
    >
      {row.depth > 0 ? (
        <span aria-hidden className="flex shrink-0 self-stretch">
          {Array.from({ length: row.depth }, (_, index) => (
            <span key={index} className="w-3.5 self-stretch border-l border-border/70" />
          ))}
        </span>
      ) : null}
      {row.hasChildren ? (
        <span
          aria-hidden
          data-session-tree-toggle=""
          className="flex size-4 shrink-0 items-center justify-center rounded-sm text-chat-foreground-faint transition-[background-color,color,transform] duration-[var(--motion-duration-fast,120ms)] ease-[var(--motion-ease-out,cubic-bezier(0.22,1,0.36,1))] hover:bg-accent hover:text-chat-foreground-strong motion-safe:active:scale-90 motion-reduce:transition-none"
          onClick={(event) => {
            event.stopPropagation()
            onToggle(row.id)
          }}
        >
          <ChevronRight
            className={cn(
              'size-3 transition-transform duration-[var(--motion-duration-base,180ms)] ease-[var(--motion-ease-spring-soft,cubic-bezier(0.22,1,0.36,1))] motion-reduce:transition-none',
              expanded && 'rotate-90'
            )}
          />
        </span>
      ) : (
        <span aria-hidden className="size-4 shrink-0" />
      )}
      <SessionTreeNodeIcon kind={row.kind} />
      {row.label ? (
        <span
          data-session-tree-label=""
          className="inline-flex max-w-28 shrink-0 items-center gap-1 rounded-full border border-border bg-chat-canvas px-1.5 text-3xs font-medium text-chat-foreground"
        >
          <Bookmark aria-hidden className="size-2.5" />
          <span className="truncate">{row.label}</span>
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{text}</span>
      {pending ? (
        <Loader2
          aria-hidden
          className="ml-auto size-3 shrink-0 animate-spin motion-reduce:animate-none"
        />
      ) : row.isLeaf ? (
        <span
          aria-hidden
          data-session-tree-active-leaf=""
          className="ml-auto size-1.5 shrink-0 rounded-full bg-chat-foreground"
        />
      ) : row.isBranchPoint ? (
        <span aria-hidden className="ml-auto shrink-0 text-2xs text-chat-foreground-faint">
          <RollingCount value={row.childCount} />
        </span>
      ) : null}
    </div>
  )
}
