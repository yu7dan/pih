import { createContext, useContext } from 'react'
import type { NativeChatShellExecution } from '../../../../../../shared/native-chat/input/commands/native-chat-shell-run'

export type NativeChatShellControl = {
  /** True when the chat's host can execute `!command` through Pi RPC bash. */
  supported: boolean
  running: boolean
  result: NativeChatShellExecution | null
  run: (command: string) => Promise<boolean>
  dismiss: () => void
  /** Present while the host exposes abortShell (Pi RPC); the card hides cancel otherwise. */
  cancel?: () => void
  /** Seam for P6's Open/Switch to terminal entry point. */
  openTerminal?: () => void
  terminalAction?: 'open' | 'switch'
  startedAt?: number | null
  finishedAt?: number | null
  cancelled?: boolean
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
