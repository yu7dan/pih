import { createContext, useContext } from 'react'

export type NativeChatShellTerminalAction = {
  onOpenTerminal: () => void
  terminalAction: 'open' | 'switch'
}

/** Surface-provided terminal seam for shared Shell cards (P3 card contract, P6 on-demand terminal). */
export const NativeChatShellTerminalContext = createContext<NativeChatShellTerminalAction | null>(
  null
)

export function useNativeChatShellTerminalAction(): NativeChatShellTerminalAction | null {
  return useContext(NativeChatShellTerminalContext)
}
