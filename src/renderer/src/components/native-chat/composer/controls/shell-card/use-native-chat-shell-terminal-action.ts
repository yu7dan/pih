import { useMemo } from 'react'
import { openOrSwitchTerminalInGroup } from '@/components/terminal/tabs/on-demand/switch-to-terminal'
import { showClientCreationActionError } from '@/lib/workspace/creation/surface-policy/client-creation-action-error'
import type { NativeChatShellTerminalAction } from './native-chat-shell-terminal-context'

/** Workspace-scoped terminal seam for Shell cards: P6 open-or-switch, never a dead button. */
export function useNativeChatShellTerminalActionForWorkspace(
  worktreeId: string | undefined,
  groupId: string | undefined
): NativeChatShellTerminalAction | null {
  return useMemo(
    () =>
      worktreeId
        ? {
            onOpenTerminal: () => {
              void openOrSwitchTerminalInGroup(worktreeId, groupId).catch(
                showClientCreationActionError
              )
            },
            terminalAction: 'open' as const
          }
        : null,
    [worktreeId, groupId]
  )
}
