import type { DashboardAgentRow } from '@/components/dashboard/rows/dashboard-agent-row'
import { useAppStore } from '@/store/index'
import { openNativeChatSubagent } from '@/components/native-chat/subagents/native-chat-open-subagent'

export function opensClaudeParentConversation(
  agent: Pick<DashboardAgentRow, 'rowSource' | 'childRow'>
): boolean {
  return agent.rowSource === 'subagent' && agent.childRow?.agentType === 'workflow-subagent'
}

export async function viewClaudeAgentFromRow(agent: DashboardAgentRow): Promise<void> {
  const state = useAppStore.getState()
  const paneKey = agent.activationPaneKey ?? agent.paneKey
  const parent = state.agentStatusByPaneKey.get(paneKey) ?? agent.entry
  if (!parent.structuredHostOwned) {
    return
  }
  // A chat pane opens the child in its own view, for any agent; the parent row shows the main agent.
  const agentId = agent.rowSource === 'subagent' ? agent.childRow?.providerId : undefined
  openNativeChatSubagent(paneKey, agentId ?? null)
}
