import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { SlidingIndicator } from '@/components/ui/motion'
import { SessionTreeRow } from './SessionTreeRow'
import type { SessionTreeGraph, SessionTreeRow as SessionTreeRowModel } from './session-tree-types'

/** Depth-first branch list: active path expanded by default, side branches fold at their fork. */
export function SessionTreeList({
  graph,
  selectedId,
  pendingEntryId,
  onSelect
}: {
  graph: SessionTreeGraph
  selectedId: string | null
  pendingEntryId: string | null
  onSelect: (id: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [overrides, setOverrides] = useState<Map<string, boolean>>(() => new Map())
  const containerRef = useRef<HTMLDivElement>(null)
  const focusAfterNavRef = useRef<string | null>(null)

  const isExpanded = useCallback(
    (id: string): boolean => {
      const override = overrides.get(id)
      if (override !== undefined) {
        return override
      }
      if (graph.activePathIds.size === 0) {
        return true
      }
      return graph.activePathIds.has(id)
    },
    [graph.activePathIds, overrides]
  )

  const visibleRows = useMemo(() => {
    const visible: SessionTreeRowModel[] = []
    const visibleIds = new Set<string>()
    for (const row of graph.rows) {
      if (row.parentId === null) {
        visible.push(row)
        visibleIds.add(row.id)
        continue
      }
      if (visibleIds.has(row.parentId) && isExpanded(row.parentId)) {
        visible.push(row)
        visibleIds.add(row.id)
      }
    }
    return visible
  }, [graph.rows, isExpanded])

  const toggle = useCallback(
    (id: string): void => {
      const row = graph.byId.get(id)
      if (!row?.hasChildren) {
        return
      }
      const nextExpanded = !isExpanded(id)
      setOverrides((previous) => {
        const next = new Map(previous)
        next.set(id, nextExpanded)
        return next
      })
      if (!nextExpanded && selectedId && selectedId !== id) {
        let ancestor = graph.byId.get(selectedId)?.parentId ?? null
        while (ancestor !== null) {
          if (ancestor === id) {
            onSelect(id)
            break
          }
          ancestor = graph.byId.get(ancestor)?.parentId ?? null
        }
      }
    },
    [graph.byId, isExpanded, onSelect, selectedId]
  )

  const focusRow = useCallback(
    (id: string): void => {
      focusAfterNavRef.current = id
      onSelect(id)
    },
    [onSelect]
  )

  useEffect(() => {
    const target = focusAfterNavRef.current
    if (target === null) {
      return
    }
    focusAfterNavRef.current = null
    const escaped = target.replace(/["\\]/g, '\\$&')
    containerRef.current?.querySelector<HTMLElement>(`[data-row-id="${escaped}"]`)?.focus()
  }, [selectedId, visibleRows])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (
      event.target instanceof Element &&
      event.target.closest('[data-session-tree-row]') === null
    ) {
      return
    }
    const rowId = selectedId ?? visibleRows[0]?.id
    if (!rowId) {
      return
    }
    const index = visibleRows.findIndex((row) => row.id === rowId)
    const row = graph.byId.get(rowId)
    if (!row || index === -1) {
      return
    }
    const move = (target: string | undefined): void => {
      if (target) {
        event.preventDefault()
        focusRow(target)
      }
    }
    switch (event.key) {
      case 'ArrowDown':
        move(visibleRows.at(Math.min(index + 1, visibleRows.length - 1))?.id)
        break
      case 'ArrowUp':
        move(visibleRows.at(Math.max(index - 1, 0))?.id)
        break
      case 'Home':
        move(visibleRows.at(0)?.id)
        break
      case 'End':
        move(visibleRows.at(-1)?.id)
        break
      case 'ArrowRight':
        event.preventDefault()
        if (row.hasChildren && !isExpanded(row.id)) {
          toggle(row.id)
        } else if (row.hasChildren) {
          move(graph.childrenById.get(row.id)?.[0])
        }
        break
      case 'ArrowLeft':
        event.preventDefault()
        if (row.hasChildren && isExpanded(row.id)) {
          toggle(row.id)
        } else if (row.parentId) {
          move(row.parentId)
        }
        break
      default:
        break
    }
  }

  const tabbableId =
    selectedId && visibleRows.some((row) => row.id === selectedId)
      ? selectedId
      : (visibleRows[0]?.id ?? null)

  return (
    <div
      ref={containerRef}
      role="tree"
      aria-label={t('components.native-chat.sessionTree.tree.label', 'Session branches')}
      data-session-tree-list=""
      onKeyDown={handleKeyDown}
      className="relative isolate scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-1.5 py-1"
    >
      <SlidingIndicator
        containerRef={containerRef}
        axis="vertical"
        activeKey={selectedId}
        activeSelector="[data-session-tree-row][data-selected]"
        variant="thumb"
      />
      {visibleRows.map((row) => (
        <SessionTreeRow
          key={row.id}
          row={row}
          expanded={isExpanded(row.id)}
          selected={row.id === selectedId}
          tabbable={row.id === tabbableId}
          pending={row.id === pendingEntryId}
          onSelect={onSelect}
          onToggle={toggle}
        />
      ))}
    </div>
  )
}
