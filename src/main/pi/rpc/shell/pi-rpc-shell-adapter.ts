import type { NativeChatShellExecution } from '../../../../shared/native-chat/input/commands/native-chat-shell-run'
import type { PiRpcSession } from '../rpc-session'

export async function runPiRpcShell(
  session: PiRpcSession,
  input: { command: string; signal?: AbortSignal }
): Promise<NativeChatShellExecution> {
  const abort = () => {
    void session.turns.abortBash({ timeoutMs: 1_000 }).catch(() => undefined)
  }
  input.signal?.addEventListener('abort', abort, { once: true })
  try {
    const result = await session.turns.runBash(input.command)
    const error = result.cancelled
      ? 'Command aborted.'
      : result.truncated
        ? (result.fullOutputError ??
          `Output truncated${result.fullOutputPath ? `; full output saved to ${result.fullOutputPath}` : '.'}`)
        : undefined
    return {
      command: input.command,
      output: result.output,
      exitCode: result.exitCode,
      ok: result.exitCode === 0 && !result.cancelled,
      ...(error ? { error } : {})
    }
  } finally {
    input.signal?.removeEventListener('abort', abort)
  }
}

export async function abortPiRpcShell(session: PiRpcSession): Promise<void> {
  await session.turns.abortBash({ timeoutMs: 1_000 })
}
