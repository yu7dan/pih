// A device's `agentSession.create` of a new Pi chat, signed as the client signs it.
import { randomUUID } from 'node:crypto'
import { structuredAgentSessionCreateFingerprint } from '../../../shared/agent-session/lifecycle/operations/structured-agent-session-mutation'

export async function createChatAs(
  call: (deviceId: string, method: string, params: unknown) => Promise<unknown>,
  deviceId: string,
  where: string,
  tabPlacement?: { afterTabId: string }
): Promise<string> {
  const sessionId = randomUUID()
  await call(deviceId, 'agentSession.create', {
    envelope: {
      sessionId,
      clientOperationId: `${Date.now()}-${randomUUID().replaceAll('-', '')}`,
      expectedRuntimeFence: null,
      payloadFingerprint: structuredAgentSessionCreateFingerprint({
        sessionId,
        worktree: where,
        agent: 'pi'
      })
    },
    worktree: where,
    agent: 'pi',
    ...(tabPlacement ? { tabPlacement } : {})
  })
  return sessionId
}
