import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'
import type { NativeChatTranscriptAgent } from '../../../../../shared/native-chat/native-chat-agent-support'
import type { NativeChatResumePoint } from '../../../../../shared/rpc-contract/native-chat/native-chat-params'

/** Where the first page starts for a client holding `resumeAfter`; its offset and timestamp catch a rewritten file. */
export function resumeIndex(
  messages: readonly NativeChatMessage[],
  resumeAfter: NativeChatResumePoint | undefined,
  _agent: NativeChatTranscriptAgent | null
): number {
  if (!resumeAfter) {
    return -1
  }
  return messages.findLastIndex(
    (message) =>
      message.id === resumeAfter.id &&
      message.transcriptOrder === resumeAfter.transcriptOrder &&
      (message.timestamp ?? null) === resumeAfter.timestamp
  )
}
