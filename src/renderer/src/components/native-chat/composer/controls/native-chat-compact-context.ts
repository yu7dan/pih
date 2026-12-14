import { createContext, useContext } from 'react'

export type NativeChatCompactControl = {
  /** Runs Pi's `/compact`, optionally with custom instructions. */
  compact?: (instructions?: string) => Promise<boolean>
}

const EMPTY: NativeChatCompactControl = {}

export const NativeChatCompactContext = createContext<NativeChatCompactControl>(EMPTY)

export function useNativeChatCompactControl(): NativeChatCompactControl {
  return useContext(NativeChatCompactContext)
}
