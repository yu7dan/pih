/** Pi terminal workers have no provider-held permission dialog; only structured chat prompts carry approvals. */
import type { AgentPaneChange } from '../../../../agent-hooks/observations/agent-transition-detector'
import type { AgentHookEventPayload } from '../../../../../shared/agent-hook-listener/listener-event'
import type {
  WorkerApprovalDecision,
  WorkerApprovalPayload
} from '../../../../../shared/orchestration/approvals/worker-approval-payload'
import type { RuntimeTerminalRowMetadata } from '../../../../../shared/terminal/runtime/runtime-terminal-contracts'
import type { RuntimeTerminalSend } from '../../../../../shared/terminal/runtime/runtime-terminal-send-contract'
import type { RuntimeTerminalWriteOptions } from '../../../terminal/input/runtime-terminal-writer'
import type { TerminalWorkerTurnStopsDeps } from '../turn-stops/terminal-worker-turn-stops'
import type { WorkerTurnStopReportDeps } from '../turn-stops/worker-turn-stop-report'

export type TerminalWorkerApprovalAnswer =
  | {
      ok: true
      approval: WorkerApprovalPayload
      optionLabel?: string
      /** False when the terminal answer could not carry a reason, so Orca mails it separately. */
      reasonDelivered?: boolean
    }
  | {
      ok: false
      code:
        | 'approval_not_open'
        | 'approval_option_missing'
        | 'approval_refused'
        | 'approval_requires_person'
      message: string
    }

export type RuntimeTerminalApprovalsHost = {
  workerTurnStopReportDeps: WorkerTurnStopReportDeps
  terminalWorkerResolution: Pick<
    TerminalWorkerTurnStopsDeps,
    'getDb' | 'getHandle' | 'getProcessIncarnation'
  >
  getPtyRecordForPaneKey: (
    paneKey: string
  ) => { ptyId: string; connectionId: string | null; isWsl: boolean | null } | null
  readCaughtUpRuledScreen: (ptyId: string) => {
    lines: readonly string[]
    tailRows?: readonly RuntimeTerminalRowMetadata[]
  } | null
  readAgentType: (paneKey: string) => string | undefined
  isPaneWorking: (paneKey: string) => boolean
  sendTerminal: (
    handle: string,
    action: { text?: string; enter?: boolean; interrupt?: boolean },
    options: RuntimeTerminalWriteOptions
  ) => Promise<RuntimeTerminalSend>
  setTimer: (run: () => void, delayMs: number) => { cancel: () => void }
}

export function createRuntimeTerminalWorkerApprovals(
  _host: RuntimeTerminalApprovalsHost
): TerminalWorkerApprovals {
  return new TerminalWorkerApprovals()
}

export class TerminalWorkerApprovals {
  admit(_hold: unknown): boolean {
    return false
  }

  observe(_event: AgentHookEventPayload): void {}

  observePaneChange(_change: AgentPaneChange): void {}

  async takeOpenApproval(
    _paneKey: string,
    _dispatchId: string
  ): Promise<WorkerApprovalPayload | null> {
    return null
  }

  markReported(_approvalId: string): void {}

  isHeld(_approvalId: string): boolean {
    return false
  }

  hasOpenApproval(_paneKey?: string): boolean {
    return false
  }

  async answer(_input: {
    dispatchId: string
    approvalId: string
    decision: WorkerApprovalDecision
    message: string
  }): Promise<TerminalWorkerApprovalAnswer> {
    return {
      ok: false,
      code: 'approval_not_open',
      message: `Approval ${_input.approvalId} is no longer open; nothing was answered.`
    }
  }
}
