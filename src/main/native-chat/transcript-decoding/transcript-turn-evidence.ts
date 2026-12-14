import type { AgentType } from '../../../shared/agent-status/contracts/agent-status-types'
import type { NativeChatMessage } from '../../../shared/native-chat/native-chat-types'

export type NativeChatTurnEvidence = {
  state: 'working' | 'completed'
  replyIndex?: number
}

export type NativeChatTurnEvidenceObserver = {
  observe(
    line: string,
    fallbackId: string,
    offset: number,
    message: NativeChatMessage | null
  ): void
  result(offsets: readonly number[]): NativeChatTurnEvidence | undefined
}

/** Legacy transcript turn evidence was provider-specific; Pi chats use structured journals. */
export function nativeChatTurnEvidenceObserverForAgent(
  _agent: AgentType
): NativeChatTurnEvidenceObserver | null {
  return null
}
