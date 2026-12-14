// The runtime's own chats, bots and workers, as the conversation seam reaches them.
import type { AgentChildWorkRecord } from '../../shared/agent-status/child-work/agent-status-child-work'
import { runtimeBotConversations } from '../bots/bot-conversations'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import { runtimeChatHost } from './external-conversation-chat'
import type { ExternalConversationHost } from './external-conversation-host'

export function countClaudeBackgroundTasks(_records: readonly AgentChildWorkRecord[]): number {
  return 0
}

export function runtimeConversationHost(runtime: OrcaRuntimeService): ExternalConversationHost {
  return {
    chat: runtimeChatHost(runtime),
    bots: runtimeBotConversations(runtime),
    workers: {
      read: async (sessionIds) => {
        const { readConnectorWorkerActivity } =
          await import('../runtime/rpc/methods/orchestration/worker/connector-worker-activity')
        return readConnectorWorkerActivity(runtime, sessionIds)
      },
      readTasks: (sessionIds) => new Map(sessionIds.map((id) => [id, 0]))
    }
  }
}
