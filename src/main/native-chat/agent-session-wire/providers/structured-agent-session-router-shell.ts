import type { StructuredAgentSessionAdapter } from './structured-agent-session-adapter'
import type { StructuredAgentSessionShellAdapterControls } from './structured-agent-session-shell-adapter-controls'

type ShellOwner = StructuredAgentSessionAdapter | null | undefined

/** Routes Pi RPC `bash` controls to the session's live adapter; absent owners fail closed. */
export function routerShellMethods(
  ownerOf: (sessionId: string) => ShellOwner
): StructuredAgentSessionShellAdapterControls {
  return {
    runShell: (input) => {
      const run = ownerOf(input.sessionId)?.runShell
      if (run) {
        return run(input)
      }
      return Promise.resolve({
        command: input.command,
        output: '',
        exitCode: null,
        ok: false,
        error: 'Shell commands are not available in this chat.'
      })
    },
    abortShell: async (input) => {
      await ownerOf(input.sessionId)?.abortShell?.(input)
    },
    shellStatus: (input) =>
      ownerOf(input.sessionId)?.shellStatus?.(input) ?? { running: false, output: '' }
  }
}
