import type { ReactNode } from 'react'
import { NativeChatShellTerminalContext } from './native-chat-shell-terminal-context'
import { useNativeChatShellTerminalActionForWorkspace } from './use-native-chat-shell-terminal-action'

/** Structured chat surface provider: Shell cards open or switch to the workspace's terminal. */
export function NativeChatShellTerminalProvider({
  pane,
  fallbackWorktreeId,
  children
}: {
  pane: { worktreeId?: string; groupId?: string }
  fallbackWorktreeId?: string
  children: ReactNode
}): React.JSX.Element {
  const action = useNativeChatShellTerminalActionForWorkspace(
    pane.worktreeId ?? fallbackWorktreeId,
    pane.groupId
  )
  return <NativeChatShellTerminalContext value={action}>{children}</NativeChatShellTerminalContext>
}
