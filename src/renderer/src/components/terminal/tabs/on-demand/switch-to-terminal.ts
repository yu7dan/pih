import { useAppStore } from '@/store/index'
import { focusTerminalTabSurface } from '@/components/terminal-pane/input/focus/focus-terminal-tab-surface'
import { openNewTerminalTabInWorkspace } from '@/store/terminals/tabs/creation/terminal-active-workspace-creation'

export const TERMINAL_TAB_CONTENT_TYPE = 'terminal' as const

export type SwitchTerminalTabCandidate = {
  id: string
  entityId: string
  contentType: string
  groupId: string
}

/** Existing terminal tabs restore as-is; switching prefers the same group, then any group. */
export function findSwitchTerminalTab<T extends SwitchTerminalTabCandidate>(
  tabs: readonly T[],
  groupId?: string
): T | null {
  const terminals = tabs.filter((tab) => tab.contentType === TERMINAL_TAB_CONTENT_TYPE)
  if (terminals.length === 0) {
    return null
  }
  if (groupId) {
    const inGroup = terminals.find((tab) => tab.groupId === groupId)
    if (inGroup) {
      return inGroup
    }
  }
  return terminals[0] ?? null
}

/** Switch to an already open terminal tab in the workspace, keeping its PTY state untouched. */
export function switchToTerminalInGroup(worktreeId: string, groupId?: string): boolean {
  const state = useAppStore.getState()
  const target = findSwitchTerminalTab(state.unifiedTabsByWorktree[worktreeId] ?? [], groupId)
  if (!target) {
    return false
  }
  if (groupId) {
    state.focusGroup(worktreeId, groupId)
  }
  state.activateTab(target.id)
  state.setActiveTab(target.entityId)
  state.setActiveTabType('terminal', worktreeId)
  const activeLeafId = state.terminalLayoutsByTabId?.[target.entityId]?.activeLeafId ?? undefined
  focusTerminalTabSurface(target.entityId, activeLeafId ?? null)
  return true
}

/** Terminal-on-demand action: reuse a restored/opened terminal tab, otherwise open one. */
export async function openOrSwitchTerminalInGroup(
  worktreeId: string,
  groupId?: string
): Promise<void> {
  if (switchToTerminalInGroup(worktreeId, groupId)) {
    return
  }
  await openNewTerminalTabInWorkspace(() => useAppStore.getState(), worktreeId, groupId)
}
