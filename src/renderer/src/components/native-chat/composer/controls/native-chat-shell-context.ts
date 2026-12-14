import { createContext, useContext } from 'react'
import type { NativeChatShellExecution } from '../../../../../../shared/native-chat/input/commands/native-chat-shell-run'

export type NativeChatShellControl = {
  /** True when the chat's host can execute `!command` through Pi RPC bash. */
  supported: boolean
  running: boolean
  result: NativeChatShellExecution | null
  run: (command: string) => Promise<boolean>
  dismiss: () => void
}

const EMPTY: NativeChatShellControl = {
  supported: false,
  running: false,
  result: null,
  run: async () => false,
  dismiss: () => {}
}

export const NativeChatShellContext = createContext<NativeChatShellControl>(EMPTY)

export function useNativeChatShellControl(): NativeChatShellControl {
  return useContext(NativeChatShellContext)
}
