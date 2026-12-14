import type { AgentSessionRecord } from '../../../shared/agent-session/lifecycle/agent-session-record'
import type { HostUsageLimitCut } from '../../native-chat/agent-session-wire/recovery/structured-agent-session-usage-limit-chain'
import type { AutomaticAccountSwitchCut, AutomaticSwitchAdapter } from './automatic-switch-adapter'

export function buildOnwardSwitchCut(
  _id: string,
  _record: AgentSessionRecord,
  _cut: HostUsageLimitCut & { turnEndedAt: number },
  _cutId: string,
  _adapter: AutomaticSwitchAdapter | undefined
): AutomaticAccountSwitchCut | undefined {
  return undefined
}
