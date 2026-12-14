import type { StructuredAgentSessionAdapter } from '../../../native-chat/agent-session-wire/providers/structured-agent-session-adapter'
import { applyPiRpcSessionOption } from './rpc-options'
import type { PiRpcSession } from '../rpc-session'

export async function applyPiRpcAdapterOption(
  session: PiRpcSession,
  input: Parameters<NonNullable<StructuredAgentSessionAdapter['setOption']>>[0]
): ReturnType<NonNullable<StructuredAgentSessionAdapter['setOption']>> {
  const result = await applyPiRpcSessionOption(
    session.connection,
    session.selected,
    input.key,
    input.value,
    { signal: input.signal },
    session.optionProof
  )
  if (input.key === 'autoCompaction') {
    session.noteAutoCompaction(input.value === 'true')
  }
  return result
}
