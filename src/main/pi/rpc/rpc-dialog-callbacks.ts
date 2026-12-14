import type { AgentSessionPromptResponse } from '../../../shared/agent-session/requests/prompts/agent-session-question-answer'
import '../../native-chat/agent-session-wire/providers/structured-agent-session-adapter'
import {
  AgentSessionPromptAnswerRejectedError,
  AgentSessionPromptUnavailableError
} from '../../native-chat/agent-session-wire/providers/structured-agent-session-adapter-errors'
import type { JsonlRpcTimelineLane } from '../../jsonl-rpc/timeline-lane'
import type { JsonlRpcRecord } from '../../jsonl-rpc/peer'
import {
  PI_RPC_FIRE_AND_FORGET_METHODS,
  piRpcDialogPresentation,
  piRpcExtensionUiEvent,
  type PiRpcDialogPresentation,
  type PiRpcExtensionUiEvent
} from './rpc-extension-dialogs'
import { PiRpcBackgroundWork } from './background-work/rpc-background-work'
import {
  PI_RPC_BACKGROUND_COMMANDS_CHANNEL,
  PI_RPC_SUBAGENTS_CHANNEL,
  PiRpcChildWorkRoster
} from './rpc-child-work-roster'
import type { AgentChildWorkEvidence } from '../../../shared/agent-status/child-work/agent-status-child-work-evidence'

type Callback = { presentation: PiRpcDialogPresentation; claimed: boolean; bytes: number }
export type PiRpcExtensionWidgetState = {
  lines: readonly string[]
  placement: 'aboveEditor' | 'belowEditor'
}
/** App dialog caps stay at half the daemon's (64 dialogs / 4 MiB) so an open dialog is never evicted behind the UI. */
export const PI_RPC_MAX_DIALOG_BYTES = 512 * 1024
export const PI_RPC_MAX_PENDING_DIALOGS = 32
export const PI_RPC_MAX_PENDING_DIALOG_BYTES = 512 * 1024

export class PiRpcDialogCallbacks {
  private readonly pending = new Map<string, Callback>()
  private pendingBytes = 0
  private refusedNoticeScope: string | null = null
  private noticeSequence = 0
  /** Non-managed extension status slots; managed rosters above consume their keys first. */
  readonly statusSlots = new Map<string, string>()
  readonly widgetSlots = new Map<string, PiRpcExtensionWidgetState>()
  tabTitle: string | null = null
  editorPrefill: string | null = null
  /** Its frames never reach presentation, the pending cap, or cancelAll at turn end. */
  readonly backgroundWork: PiRpcBackgroundWork
  private readonly childWork: PiRpcChildWorkRoster[]
  constructor(
    private readonly lane: JsonlRpcTimelineLane,
    private readonly send: (frame: JsonlRpcRecord) => Promise<void>,
    private readonly onFailed: (error: Error) => void,
    backgroundWorkDirectory: string | null,
    private readonly onChildWork: (evidence: AgentChildWorkEvidence[]) => void,
    private readonly onExtensionUi?: (event: PiRpcExtensionUiEvent) => void
  ) {
    this.backgroundWork = new PiRpcBackgroundWork(backgroundWorkDirectory)
    this.childWork = [PI_RPC_SUBAGENTS_CHANNEL, PI_RPC_BACKGROUND_COMMANDS_CHANNEL].map(
      (channel) => new PiRpcChildWorkRoster(onChildWork, channel)
    )
  }

  get hasPending(): boolean {
    return this.pending.size > 0
  }

  liveSubagents(): string[] {
    return this.childWork[0]?.liveIds() ?? []
  }

  liveCommands(): string[] {
    return this.childWork[1]?.liveIds() ?? []
  }

  /** The child exited: its dialogs and any probe awaiting an answer can never be answered. */
  close(): void {
    this.cancelAll()
    this.statusSlots.clear()
    this.widgetSlots.clear()
    this.tabTitle = null
    this.editorPrefill = null
    this.backgroundWork.end()
    let hadLive = false
    for (const roster of this.childWork) {
      hadLive = roster.clear() || hadLive
    }
    if (hadLive) {
      this.onChildWork([{ type: 'session-ended', observedAt: Date.now() }])
    }
  }

  receive(frame: JsonlRpcRecord): void {
    if (
      this.backgroundWork.receive(frame) ||
      this.childWork.some((roster) => roster.receive(frame))
    ) {
      return
    }
    if (typeof frame.method === 'string' && PI_RPC_FIRE_AND_FORGET_METHODS.has(frame.method)) {
      const event = piRpcExtensionUiEvent(frame)
      if (event) {
        this.applyExtensionUi(event)
      }
      return
    }
    const id = typeof frame.id === 'string' || typeof frame.id === 'number' ? frame.id : null
    if (id !== null && this.pending.has(String(id))) {
      throw new Error('Pi dialog identity or capacity violation')
    }
    if (this.pending.size >= PI_RPC_MAX_PENDING_DIALOGS) {
      if (id !== null) {
        this.refuseDialog(id)
      }
      return
    }
    const frameBytes = Buffer.byteLength(JSON.stringify(frame))
    if (
      frameBytes > PI_RPC_MAX_DIALOG_BYTES ||
      this.pendingBytes + frameBytes > PI_RPC_MAX_PENDING_DIALOG_BYTES
    ) {
      if (id !== null) {
        this.refuseDialog(id)
      }
      return
    }
    const presentation = piRpcDialogPresentation(frame)
    if (!presentation) {
      if (id !== null) {
        void this.send({ type: 'extension_ui_response', id, cancelled: true }).catch(
          (error: unknown) =>
            this.onFailed(error instanceof Error ? error : new Error(String(error)))
        )
      }
      return
    }
    const key = String(presentation.id)
    const bytes = Math.max(frameBytes, Buffer.byteLength(JSON.stringify(presentation.body)))
    if (
      bytes > PI_RPC_MAX_DIALOG_BYTES ||
      this.pendingBytes + bytes > PI_RPC_MAX_PENDING_DIALOG_BYTES
    ) {
      this.refuseDialog(presentation.id)
      return
    }
    this.pending.set(key, { presentation, claimed: false, bytes })
    this.pendingBytes += bytes
    this.lane.apply([{ type: 'request.open', request: key, body: presentation.body }])
  }

  private applyExtensionUi(event: PiRpcExtensionUiEvent): void {
    switch (event.type) {
      case 'notify':
        this.lane.apply([
          {
            type: 'item.close',
            item: `extension-notice:${
              event.id !== undefined ? String(event.id) : String(++this.noticeSequence)
            }`,
            body: {
              kind: 'status',
              ...(event.notifyType === 'info' ? {} : { tone: event.notifyType }),
              text: event.message
            }
          }
        ])
        break
      case 'status':
        if (event.text === null) {
          this.statusSlots.delete(event.key)
        } else {
          this.statusSlots.set(event.key, event.text)
        }
        break
      case 'widget':
        if (event.lines === null) {
          this.widgetSlots.delete(event.key)
        } else {
          this.widgetSlots.set(event.key, {
            lines: [...event.lines],
            placement: event.placement
          })
        }
        break
      case 'title':
        this.tabTitle = event.title
        break
      case 'prefill':
        this.editorPrefill = event.text
        break
    }
    this.onExtensionUi?.(event)
  }

  private refuseDialog(id: string | number): void {
    void this.send({ type: 'extension_ui_response', id, cancelled: true }).catch((error: unknown) =>
      this.onFailed(error instanceof Error ? error : new Error(String(error)))
    )
    const scope = this.lane.openTurnId ?? 'session'
    if (this.refusedNoticeScope !== scope) {
      this.refusedNoticeScope = scope
      this.lane.apply([
        {
          type: 'item.close',
          item: `dialog-too-large:${scope}`,
          body: {
            kind: 'status',
            tone: 'warning',
            text: 'Pi requested a dialog that was too large or exceeded the open dialog limit, so Orca cancelled it.'
          }
        }
      ])
    }
  }

  async respond(
    itemId: string,
    response: AgentSessionPromptResponse | null,
    commit: () => Promise<void>,
    answer = true
  ): Promise<void> {
    const entry = [...this.pending].find(([key]) => this.lane.isRequestRow(itemId, key))
    if (!entry || entry[1].claimed) {
      throw new AgentSessionPromptUnavailableError(itemId)
    }
    const [key, callback] = entry
    let reply: Record<string, unknown>
    try {
      reply = callback.presentation.reply(response)
    } catch (error) {
      throw new AgentSessionPromptAnswerRejectedError(
        error instanceof Error ? error.message : 'Invalid Pi dialog answer'
      )
    }
    callback.claimed = true
    try {
      await commit()
      if (this.pending.get(key) !== callback) {
        throw new AgentSessionPromptUnavailableError(itemId)
      }
      if (answer) {
        await this.send({ type: 'extension_ui_response', id: callback.presentation.id, ...reply })
      }
      // cancelAll() during send already dropped this callback; key may now hold a new dialog.
      if (this.pending.get(key) === callback) {
        this.pending.delete(key)
        this.pendingBytes -= callback.bytes
      }
    } catch (error) {
      callback.claimed = false
      throw error
    }
  }

  cancelAll(): void {
    for (const [key, callback] of this.pending) {
      this.lane.apply([{ type: 'request.withdrawn', request: key }])
      void this.send({
        type: 'extension_ui_response',
        id: callback.presentation.id,
        cancelled: true
      }).catch(() => {})
    }
    this.pending.clear()
    this.pendingBytes = 0
    this.refusedNoticeScope = null
  }
}
