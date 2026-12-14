import type { HostUsageLimitCut } from '../../native-chat/agent-session-wire/recovery/structured-agent-session-usage-limit-chain'
import type { AccountSwitchSettings, ManagedAccountLane } from './automatic-switch-reason'
import type { AutomaticAccountSwitchCut } from './automatic-switch-adapter'

export type { AccountSwitchSettings, ManagedAccountLane, AutomaticAccountSwitchCut }

export const automaticSwitchCutIdentity = (
  id: string,
  cut: Pick<HostUsageLimitCut, 'turnItemId' | 'resetsAt'>
): string => `${id}:${cut.turnItemId ?? ''}:${cut.resetsAt ?? ''}`
