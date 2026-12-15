import React, { useState } from 'react'
import { ChevronRight, SquareTerminal, Users } from 'lucide-react'
import { Collapsible, CollapsibleTrigger } from '@/components/ui/collapsible'
import { SpringCollapse } from '@/components/ui/motion'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { openOrSwitchTerminalInGroup } from '@/components/terminal/tabs/on-demand/switch-to-terminal'
import { showClientCreationActionError } from '@/lib/workspace/creation/surface-policy/client-creation-action-error'

const ROW_CLASS =
  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-worktree-sidebar-foreground/60 transition-colors hover:bg-worktree-sidebar-foreground/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-worktree-sidebar-ring'

/** Advanced/collapsed secondary layer: multi-task collaboration and on-demand terminal live here. */
export function SidebarAdvancedSection(): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const activeGroupIdByWorktree = useAppStore((s) => s.activeGroupIdByWorktree)
  const openSettingsTarget = useAppStore((s) => s.openSettingsTarget)
  const openSettingsPage = useAppStore((s) => s.openSettingsPage)

  const openOrchestration = (): void => {
    openSettingsTarget({ pane: 'orchestration', repoId: null })
    openSettingsPage()
  }
  const openTerminal = (): void => {
    if (!activeWorktreeId) {
      return
    }
    void openOrSwitchTerminalInGroup(
      activeWorktreeId,
      activeGroupIdByWorktree[activeWorktreeId]
    ).catch(showClientCreationActionError)
  }

  return (
    <section
      data-sidebar-advanced=""
      className="mt-1 flex flex-col border-t border-worktree-sidebar-border/70 px-2 pt-1 pb-1"
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className={cn(ROW_CLASS, 'text-worktree-sidebar-foreground/55')}
            aria-expanded={open}
            data-sidebar-advanced-trigger=""
          >
            <ChevronRight
              className={cn(
                'size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none',
                open && 'rotate-90'
              )}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="flex-1 truncate">{t('sidebar.advanced.title', 'Advanced')}</span>
          </button>
        </CollapsibleTrigger>
        <SpringCollapse open={open}>
          <div className="mt-0.5 flex flex-col gap-0.5 pl-1.5">
            <button
              type="button"
              className={ROW_CLASS}
              data-sidebar-advanced-orchestration=""
              onClick={openOrchestration}
            >
              <Users className="size-4 shrink-0 opacity-75" strokeWidth={1.75} aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">
                  {t('sidebar.advanced.multiTask', 'Multi-task collaboration')}
                </span>
                <span className="truncate text-[10px] font-normal text-worktree-sidebar-foreground/50">
                  {t('sidebar.advanced.multiTaskHint', 'Pi subtasks · orchestration & workers')}
                </span>
              </span>
            </button>
            <button
              type="button"
              className={ROW_CLASS}
              data-sidebar-advanced-terminal=""
              onClick={openTerminal}
              disabled={!activeWorktreeId}
            >
              <SquareTerminal
                className="size-4 shrink-0 opacity-75"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="flex-1 truncate">
                {t('sidebar.advanced.openTerminal', 'Open terminal')}
              </span>
            </button>
          </div>
        </SpringCollapse>
      </Collapsible>
    </section>
  )
}
