import type { TuiAgent } from './tui-agent'

export type AcpChatCommandSpec = {
  readonly command: string
  readonly args: readonly string[]
}

export const ACP_CHAT_COMMAND_IGNORING_TERMINAL = {} as const satisfies Partial<
  Record<TuiAgent, AcpChatCommandSpec>
>

export function acpChatCommandIgnoringTerminal(_agent: TuiAgent): string | undefined {
  return undefined
}
