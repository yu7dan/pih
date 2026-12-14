import type { StructuredAgentSessionAdapter } from '../../../native-chat/agent-session-wire/providers/structured-agent-session-adapter'
import type { PiRpcSession } from '../rpc-session'

type CancelInput = Parameters<NonNullable<StructuredAgentSessionAdapter['cancelTurn']>>[0]

export async function cancelPiRpcTurn(
  session: PiRpcSession,
  input: CancelInput
): ReturnType<NonNullable<StructuredAgentSessionAdapter['cancelTurn']>> {
  const turnId = await (input.resolveLiveTurnId?.() ?? session.lane.openTurnId)
  if (input.turnId !== undefined && input.turnId !== turnId) {
    return { cancelled: false }
  }
  if (!turnId && !session.turns.holdsDispatch) {
    return { cancelled: false }
  }
  const clearedQueue = await session.turns.stopAndClearQueue().catch(() => ({
    steering: [] as string[],
    followUp: [] as string[]
  }))
  session.dialogs.cancelAll()
  await session.connection.request('abort', {}, { timeoutMs: 2_000 })
  return {
    cancelled: true,
    ...(turnId ? { turnId } : {}),
    ...(clearedQueue.steering.length > 0 || clearedQueue.followUp.length > 0
      ? {
          clearedQueue: {
            steering: [...clearedQueue.steering],
            followUp: [...clearedQueue.followUp]
          }
        }
      : {})
  }
}
