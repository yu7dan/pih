import type { AgentStatusIpcPayload } from '../../../../shared/agent-status/contracts/agent-status-ipc-payload'
import type { AgentPaneChange } from '../../../agent-hooks/observations/agent-transition-detector'

export type TerminalLimitSwitchOutcome =
  | { outcome: 'moved'; continued: boolean }
  | { outcome: 'unmoved'; reasonText?: string }

/** Account switching is stripped; terminal panes never auto-switch on a usage limit. */
export class TerminalUsageLimit {
  constructor(_deps: unknown) {}

  observe(_change: AgentPaneChange): void {}

  awaitLimitSwitch(
    _paneKey: string,
    _stateStartedAt: number
  ): Promise<TerminalLimitSwitchOutcome> | null {
    return null
  }

  classifyLimit(_row: AgentStatusIpcPayload, _now: number): null {
    return null
  }
}
