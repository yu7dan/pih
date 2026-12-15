import { selectKnownWorktreeById } from '@/store/workspaces/selection/known-worktree-selection'
import type { AppState } from '@/store/types'

export function selectOnboardingWorkspaceId(state: AppState): string | null {
  return selectKnownWorktreeById(state, state.activeWorktreeId) ? state.activeWorktreeId : null
}

export function selectOnboardingWorkspaceName(state: AppState): string | null {
  const workspace = selectKnownWorktreeById(state, state.activeWorktreeId)
  if (!workspace) {
    return null
  }
  const record = workspace as { displayName?: string; name?: string }
  return record.displayName ?? record.name ?? null
}
