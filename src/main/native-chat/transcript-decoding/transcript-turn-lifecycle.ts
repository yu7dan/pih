import type { AgentType } from '../../../shared/agent-status/contracts/agent-status-types'
import type { NativeChatTurnLifecycle } from '../../../shared/native-chat/native-chat-types'

export type NativeChatTurnLifecycleDecoder = (
  line: string,
  fallbackId: string
) => NativeChatTurnLifecycle | null

export function nativeChatTurnLifecycleDecoderForAgent(
  _agent: AgentType
): NativeChatTurnLifecycleDecoder | null {
  return null
}
