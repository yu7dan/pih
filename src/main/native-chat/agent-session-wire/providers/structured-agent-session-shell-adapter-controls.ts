import type { NativeChatShellExecution } from '../../../../shared/native-chat/input/commands/native-chat-shell-run'

export type StructuredAgentSessionShellAdapterControls = {
  /** Pi RPC `bash`: runs a shell command out of model context and returns its output. */
  runShell?(input: {
    sessionId: string
    fence: number
    command: string
    signal?: AbortSignal
  }): Promise<NativeChatShellExecution>
  /** Pi RPC `abort_bash`: cancels the running shell command. */
  abortShell?(input: { sessionId: string; fence: number }): Promise<void>
  /** Live shell run status for a chat's child. */
  shellStatus?(input: { sessionId: string; fence: number }): {
    running: boolean
    output: string
  }
}
