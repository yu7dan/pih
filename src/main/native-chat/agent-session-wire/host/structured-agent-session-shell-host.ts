import type { NativeChatShellExecution } from '../../../../shared/native-chat/input/commands/native-chat-shell-run'
import type { StructuredAgentSessionHostSession } from './structured-agent-session-host-types'
import type { StructuredAgentSessionAdapter } from '../providers/structured-agent-session-adapter'

type HostSessions = ReadonlyMap<string, StructuredAgentSessionHostSession>

/** Pi RPC `bash` (`!command`): never a model prompt and never the bash tool. */
export function runHostShell(
  sessions: HostSessions,
  adapter: StructuredAgentSessionAdapter,
  sessionId: string,
  command: string,
  signal?: AbortSignal
): Promise<NativeChatShellExecution> {
  const child = sessions.get(sessionId)?.child
  if (!child || child.phase !== 'ready' || child.close) {
    return Promise.resolve({
      command,
      output: '',
      exitCode: null,
      ok: false,
      error: 'Shell commands require a running Pi chat.'
    })
  }
  const run = adapter.runShell
  if (!run) {
    return Promise.resolve({
      command,
      output: '',
      exitCode: null,
      ok: false,
      error: 'Shell commands are not available in this chat.'
    })
  }
  return run({ sessionId, fence: child.fence, command, ...(signal ? { signal } : {}) })
}

export async function abortHostShell(
  sessions: HostSessions,
  adapter: StructuredAgentSessionAdapter,
  sessionId: string
): Promise<void> {
  const child = sessions.get(sessionId)?.child
  if (!child || child.phase !== 'ready' || child.close) {
    return
  }
  await adapter.abortShell?.({ sessionId, fence: child.fence })
}

export function hostShellStatus(
  sessions: HostSessions,
  adapter: StructuredAgentSessionAdapter,
  sessionId: string
): { running: boolean; output: string } {
  const child = sessions.get(sessionId)?.child
  if (!child || child.phase !== 'ready' || child.close) {
    return { running: false, output: '' }
  }
  return (
    adapter.shellStatus?.({ sessionId, fence: child.fence }) ?? {
      running: false,
      output: ''
    }
  )
}
