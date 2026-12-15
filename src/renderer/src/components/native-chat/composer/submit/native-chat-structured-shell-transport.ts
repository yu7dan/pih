import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { NativeChatShellExecution } from '../../../../../../shared/native-chat/input/commands/native-chat-shell-run'
import { callStructuredAgentSession } from '@/runtime/native-chat/requests/structured-agent-session-call'

export type StructuredShellTransport = {
  runShell?: (command: string) => Promise<NativeChatShellExecution>
  abortShell?: () => Promise<void>
  shellStatus?: () => Promise<{ running: boolean; output: string }>
}

/** Pi RPC `bash` (`!command`): final output, abort and live status, all scoped to this session. */
export function structuredShellTransport(
  agent: string,
  target: RuntimeClientTarget,
  sessionId: string
): StructuredShellTransport {
  if (agent !== 'pi') {
    return {}
  }
  return {
    runShell: async (command: string): Promise<NativeChatShellExecution> => {
      try {
        return await callStructuredAgentSession<NativeChatShellExecution>(
          target,
          'agentSession.runShell',
          { sessionId, command }
        )
      } catch (error) {
        return {
          command,
          output: '',
          exitCode: null,
          ok: false,
          error: error instanceof Error ? error.message : String(error)
        }
      }
    },
    abortShell: async (): Promise<void> => {
      await callStructuredAgentSession<unknown>(target, 'agentSession.abortShell', { sessionId })
    },
    shellStatus: async (): Promise<{ running: boolean; output: string }> =>
      await callStructuredAgentSession<{ running: boolean; output: string }>(
        target,
        'agentSession.shellStatus',
        { sessionId }
      )
  }
}
