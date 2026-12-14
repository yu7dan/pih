/* eslint-disable max-lines -- Why: Pi's turn state machine couples live delivery, settlement and queue control; splitting its guards would spread one open turn across files. */
import type { AgentSessionFailureFact } from '../../../shared/agent-session/failures/agent-session-failure'
import type {
  AgentSessionDispatchOutcome,
  StructuredAgentSessionCommandRun
} from '../../native-chat/agent-session-wire/providers/structured-agent-session-adapter'
import type { JsonlRpcRecord } from '../../jsonl-rpc/peer'
import { PiRpcCompaction } from './rpc-compaction'
import { PiRpcContextUsage } from './rpc-context-usage'
import { PiRpcMessages, piRpcSkippedEventNotice } from './rpc-messages'
import { PiRpcPromptDelivery, piRpcFailureFact } from './prompts/rpc-prompt-delivery'
import { PiRpcIdleCheck } from './rpc-idle-check'
import { piRpcRetryAborted, piRpcRetryActivity, piRpcRetryFailure } from './rpc-retry-activity'
import {
  isPiRpcUnknownCommandError,
  piRpcBashResultSchema,
  piRpcClearQueueResultSchema,
  piRpcQueueCommandReplySchema,
  piRpcQueueModeSchema,
  piRpcQueueUpdateSchema,
  piRpcSkippedEvent,
  type PiRpcBashResult,
  type PiRpcClearQueueResult,
  type PiRpcDeliveryIntent,
  type PiRpcMessage,
  type PiRpcPromptDisposition,
  type PiRpcPromptImage,
  type PiRpcQueueMode,
  type PiRpcQueueSnapshot,
  type PiRpcRequestOptions,
  type PiRpcRequester
} from './rpc-protocol'
import { placePiRpcIdleRows, showPiRpcIdleRows } from './rpc-idle-rows'
import type { PiRpcTurnDeps } from './rpc-session-contracts'
import { interpretReplayedPiPromptReply, piTurnEndEvents } from './relay/pi-relay-reattach'

export type { PiRpcDeliveryIntent } from './rpc-protocol'

/** Prompt replies can be idless and arrive after dialogs; they have no elapsed-time deadline. */
export class PiRpcTurns {
  readonly context = new PiRpcContextUsage()
  private readonly messages: PiRpcMessages
  private readonly delivery: PiRpcPromptDelivery
  private readonly idleCheck: PiRpcIdleCheck
  readonly controls: PiRpcTurnsControls
  private revision = 0
  private turn = 0
  private bashRunning = false
  private bashOutput = ''
  private active?: string
  private settling = false
  private turnSettling = false
  readonly compaction = new PiRpcCompaction(this.context)
  private stopped = false
  private ended = false
  private adopted?: 'idle' | 'ended'
  private failure?: AgentSessionFailureFact
  private opening = false

  constructor(private readonly deps: PiRpcTurnDeps) {
    this.controls = new PiRpcTurnsControls(deps)
    this.messages = new PiRpcMessages(deps.generation, this.context)
    this.idleCheck = new PiRpcIdleCheck({
      request: () => deps.request('get_state'),
      prepareObservation: deps.prepareStateObservation,
      current: (revision) =>
        !this.ended && this.settling && !this.compaction.running && revision === this.revision,
      settled: (state) => {
        this.deps.lane.apply(this.context.setModel(state.model ?? undefined, Date.now()))
        this.finish()
      },
      failed: deps.failed
    })
    this.delivery = new PiRpcPromptDelivery({
      send: (frame) => deps.send(frame),
      settled: deps.settled,
      failed: deps.failed,
      accepted: (id, at, held) => {
        deps.accepting?.(id, this.opening)
        this.open(at)
        this.deps.lane.apply([
          { type: 'input.accepted', clientMessageId: id, requestedAt: at },
          ...held
        ])
      },
      commandOnly: () => {
        this.awaitingRunTrigger = false
        this.commandCompleted()
      },
      rejectedAfterAcceptance: (fact) => (this.failure = fact),
      beforeWrite: () => this.touch(),
      refused: (held) => {
        showPiRpcIdleRows(held, deps)
        if (!this.active) {
          return
        }
        this.settling = true
        this.turnSettling = false
        this.idleCheck.schedule(this.revision)
      }
    })
  }

  get settlingTurn(): boolean {
    return this.settling && this.turnSettling
  }
  get holdsDispatch(): boolean {
    return this.delivery.holdsDispatch
  }
  get working(): boolean {
    return this.active !== undefined
  }
  get activity(): number {
    return this.revision
  }
  get pendingQueue() {
    return this.controls.pendingQueue
  }
  get clearedQueue() {
    return this.controls.clearedQueue
  }

  async submit(
    id: string,
    at: number,
    frame: JsonlRpcRecord,
    before?: () => Promise<void>,
    intent?: PiRpcDeliveryIntent
  ): Promise<AgentSessionDispatchOutcome> {
    if (this.ended) {
      throw new Error('Pi session ended before dispatch')
    }
    return this.delivery.submit(
      id,
      at,
      this.controls.deliveryFrame(frame, this.working, intent),
      before
    )
  }

  steer(...args: Parameters<PiRpcTurnsControls['steer']>) {
    return this.controls.steer(...args)
  }
  followUp(...args: Parameters<PiRpcTurnsControls['followUp']>) {
    return this.controls.followUp(...args)
  }
  setSteeringMode(...args: Parameters<PiRpcTurnsControls['setSteeringMode']>) {
    return this.controls.setSteeringMode(...args)
  }
  setFollowUpMode(...args: Parameters<PiRpcTurnsControls['setFollowUpMode']>) {
    return this.controls.setFollowUpMode(...args)
  }
  clearQueue(...args: Parameters<PiRpcTurnsControls['clearQueue']>) {
    return this.controls.clearQueue(...args)
  }
  setAutoCompaction(...args: Parameters<PiRpcTurnsControls['setAutoCompaction']>) {
    return this.controls.setAutoCompaction(...args)
  }
  setAutoRetry(...args: Parameters<PiRpcTurnsControls['setAutoRetry']>) {
    return this.controls.setAutoRetry(...args)
  }
  async abortRetry(...args: Parameters<PiRpcTurnsControls['abortRetry']>): Promise<void> {
    this.stopped = true
    await this.controls.abortRetry(...args)
  }

  async runBash(command: string, options?: PiRpcRequestOptions): Promise<PiRpcBashResult> {
    this.bashRunning = true
    this.bashOutput = ''
    try {
      const result = piRpcBashResultSchema.parse(
        await this.deps.request(
          'bash',
          { command, excludeFromContext: true },
          options ?? { timeoutMs: null }
        )
      )
      return result
    } finally {
      this.bashRunning = false
    }
  }

  async abortBash(options?: PiRpcRequestOptions): Promise<void> {
    await this.deps.request('abort_bash', {}, options)
  }

  bashStatus(): { running: boolean; output: string } {
    return { running: this.bashRunning, output: this.bashOutput }
  }

  receive(frame: JsonlRpcRecord): void {
    if (this.ended) {
      return
    }
    const at = Date.now()
    switch (frame.type) {
      case 'bash_execution_update':
        if (typeof frame.delta === 'string') {
          this.bashOutput += frame.delta
        }
        return
      case 'response':
        if (frame.command !== 'prompt') {
          return
        }
        if (this.delivery.hasPendingAcknowledgement || !this.deps.reattached) {
          this.delivery.reply(frame)
        } else if (this.active) {
          const replayed = interpretReplayedPiPromptReply(frame)
          if (replayed) {
            this.failure = replayed.failure ?? this.failure
            this.commandCompleted()
          }
        }
        return
      case 'queue_update':
        this.controls.receiveQueue(frame)
        return
      case 'agent_start': {
        // A run Pi starts while idle (an extension wake) opens with its own prompt.
        const idle = !this.active
        this.adopted = undefined
        this.touch()
        this.open(at)
        // From idle, the send this run takes opened the turn; it joined none.
        this.opening = idle
        this.awaitingRunTrigger = this.delivery.consumeNext() || idle
        this.opening = false
        return
      }
      case 'message_start':
      case 'message_update':
      case 'message_end': {
        const { message, events } = this.messages.message(frame, at)
        if (!this.active && message?.role === 'custom') {
          return placePiRpcIdleRows(events, this.delivery, this.deps)
        }
        this.touch()
        if (message && frame.type === 'message_end') {
          this.messageEnded(message)
        }
        this.deps.lane.apply(events)
        return
      }
      case 'tool_execution_start':
      case 'tool_execution_update':
      case 'tool_execution_end':
        this.touch()
        this.deps.lane.apply(this.messages.tool(frame))
        return
      case 'turn_end':
        this.refreshUsage()
        break
      case 'agent_end':
        if (this.active && this.adopted === 'idle' && !this.deps.endedReplay) {
          this.commandCompleted()
        }
        break
      case 'agent_settled':
        if (frame.aborted === true) {
          this.stopped = true
        }
        this.commandCompleted()
        return
      case 'compaction_start':
      case 'auto_compaction_start':
        this.revision++
        this.deps.lane.apply(this.compaction.start())
        return
      case 'compaction_end':
      case 'auto_compaction_end':
        this.deps.lane.apply(this.compaction.end(frame))
        if (frame.willRetry === true) {
          this.failure = undefined
        }
        this.refreshUsage()
        if (this.settling) {
          this.idleCheck.schedule(this.revision)
        }
        return
      case 'auto_retry_start':
        this.touch()
        this.deps.lane.apply([piRpcRetryActivity(frame)])
        return
      case 'auto_retry_end':
        this.deps.lane.apply([piRpcRetryActivity(frame)])
        if (piRpcRetryAborted(frame)) {
          this.stopped = true
        }
        this.failure = piRpcRetryFailure(frame)
        break
    }
  }

  /** Settlement rides on the small agent_settled; a skipped event still applies its head. */
  skipped(type: string, prefix: string): void {
    const { head, contentLost } = piRpcSkippedEvent(type, prefix)
    if (head) {
      this.receive(head)
    }
    if (contentLost && this.active && !this.ended) {
      this.deps.lane.apply([piRpcSkippedEventNotice(this.active)])
    }
  }

  stop(): void {
    this.stopped = true
    void this.controls.clearQueueForStop()
  }

  /** Clear Pi's queued texts before aborting and return them for the composer to restore. */
  stopAndClearQueue() {
    this.stop()
    return this.controls.clearQueueForStop()
  }

  beginCommand(command: StructuredAgentSessionCommandRun): void {
    if (this.active) {
      throw new Error('Pi is still working')
    }
    this.deps.lane.beginCommand(command)
    this.markAdopted(command.turnId)
  }

  markAdopted(turnId: string, mode?: 'idle' | 'ended'): string {
    this.active = turnId
    this.failure = undefined
    this.stopped = false
    this.adopted = mode
    this.revision++
    return turnId
  }

  interruptAdopted(turn: string): void {
    if (!this.ended && this.active === turn && this.adopted === 'idle' && !this.settling) {
      this.finish(true)
    }
  }

  commandCompleted(): void {
    if (this.deps.endedReplay) {
      this.finish()
      return
    }
    this.settling = this.turnSettling = true
    this.idleCheck.schedule(this.revision)
  }

  commandRejected(): void {
    if (this.active) {
      this.deps.lane.forgetCommand(this.active)
    }
    this.active = undefined
    this.settling = false
    this.revision++
  }

  end(): void {
    this.ended = true
    this.revision++
    this.idleCheck.dispose()
    this.delivery.end()
    this.compaction.release()
  }

  private awaitingRunTrigger = false

  private open(at: number): void {
    if (this.active) {
      return
    }
    this.active = `run:${this.deps.generation}:${++this.turn}`
    this.failure = undefined
    this.stopped = false
    this.controls.reset()
    this.deps.lane.apply([{ type: 'turn.open', turn: this.active, at }])
  }

  private finish(interruptedUnknown = false): void {
    if (!this.active) {
      this.settling = false
      return
    }
    this.deps.lane.apply(
      interruptedUnknown
        ? [{ type: 'turn.end', at: Date.now(), state: 'interrupted' }]
        : piTurnEndEvents(this.active, this.stopped, this.failure)
    )
    this.active = this.adopted = undefined
    this.settling = false
    this.messages.reset()
    this.deps.idle()
    this.deps.claimHistory?.()
  }

  private messageEnded({ role, stopReason, errorMessage }: PiRpcMessage): void {
    // A run's first message is the prompt that started it; later user echoes consume queued inputs.
    if (role === 'user' && !this.awaitingRunTrigger) {
      this.delivery.consumeNext()
    }
    if (role !== 'system') {
      this.awaitingRunTrigger = false
    }
    if (role === 'assistant') {
      this.failure =
        stopReason === 'error'
          ? piRpcFailureFact(errorMessage || 'Pi request failed', 'providerResponseFailed')
          : undefined
    }
  }

  private refreshUsage(): void {
    if (this.deps.endedReplay) {
      return
    }
    void this.deps
      .request('get_session_stats')
      .then((value) => {
        if (!this.ended) {
          this.deps.lane.apply(this.context.stats(value, Date.now()))
        }
      })
      .catch((error: unknown) => this.deps.diagnostic?.(error))
  }
  private touch(): void {
    this.revision++
    this.settling = false
  }
}

const EMPTY_QUEUE: PiRpcQueueSnapshot = { steering: [], followUp: [] }

/** Turns' queue, delivery-intent and control-command state, kept apart from turn lifecycle. */
export class PiRpcTurnsControls {
  private readonly unsupported = new Set<string>()
  private queue: PiRpcQueueSnapshot = EMPTY_QUEUE
  private stopClear?: Promise<PiRpcClearQueueResult>
  private cleared?: PiRpcClearQueueResult
  constructor(private readonly rpc: PiRpcRequester) {}

  get pendingQueue(): PiRpcQueueSnapshot {
    return this.queue
  }
  get clearedQueue(): PiRpcClearQueueResult | undefined {
    return this.cleared
  }
  reset(): void {
    this.stopClear = undefined
    this.cleared = undefined
  }
  deliveryFrame(
    frame: JsonlRpcRecord,
    working: boolean,
    intent?: PiRpcDeliveryIntent
  ): JsonlRpcRecord {
    const explicit = typeof frame.streamingBehavior === 'string' ? frame.streamingBehavior : intent
    if (!working) {
      if (!('streamingBehavior' in frame)) {
        return frame
      }
      const rest = { ...frame }
      delete rest.streamingBehavior
      return rest
    }
    return { ...frame, streamingBehavior: explicit === 'followUp' ? 'followUp' : 'steer' }
  }
  receiveQueue(frame: JsonlRpcRecord): void {
    const parsed = piRpcQueueUpdateSchema.safeParse(frame)
    if (parsed.success) {
      this.queue = { steering: [...parsed.data.steering], followUp: [...parsed.data.followUp] }
    }
  }
  steer(
    message: string,
    images?: readonly PiRpcPromptImage[],
    options?: PiRpcRequestOptions
  ): Promise<PiRpcPromptDisposition> {
    return this.prompt('steer', message, images, options)
  }
  followUp(
    message: string,
    images?: readonly PiRpcPromptImage[],
    options?: PiRpcRequestOptions
  ): Promise<PiRpcPromptDisposition> {
    return this.prompt('follow_up', message, images, options)
  }
  async setSteeringMode(mode: PiRpcQueueMode, options?: PiRpcRequestOptions): Promise<void> {
    await this.rpc.request('set_steering_mode', { mode: piRpcQueueModeSchema.parse(mode) }, options)
  }
  async setFollowUpMode(mode: PiRpcQueueMode, options?: PiRpcRequestOptions): Promise<void> {
    await this.rpc.request(
      'set_follow_up_mode',
      { mode: piRpcQueueModeSchema.parse(mode) },
      options
    )
  }
  async clearQueue(options?: PiRpcRequestOptions): Promise<PiRpcClearQueueResult> {
    const result = piRpcClearQueueResultSchema.parse(
      await this.rpc.request('clear_queue', {}, options)
    )
    this.queue = EMPTY_QUEUE
    this.cleared = result
    return result
  }
  setAutoCompaction(enabled: boolean, options?: PiRpcRequestOptions): Promise<void> {
    return this.optional('set_auto_compaction', async () => {
      await this.rpc.request('set_auto_compaction', { enabled }, options)
    })
  }
  setAutoRetry(enabled: boolean, options?: PiRpcRequestOptions): Promise<void> {
    return this.optional('set_auto_retry', async () => {
      await this.rpc.request('set_auto_retry', { enabled }, options)
    })
  }
  abortRetry(options?: PiRpcRequestOptions): Promise<void> {
    return this.optional('abort_retry', async () => {
      await this.rpc.request('abort_retry', {}, options)
    })
  }
  clearQueueForStop(): Promise<PiRpcClearQueueResult> {
    this.stopClear ??= this.performStopClear()
    return this.stopClear
  }
  private async prompt(
    command: 'steer' | 'follow_up',
    message: string,
    images?: readonly PiRpcPromptImage[],
    options?: PiRpcRequestOptions
  ): Promise<PiRpcPromptDisposition> {
    const params = { message, ...(images?.length ? { images: [...images] } : {}) }
    const reply = piRpcQueueCommandReplySchema.parse(
      await this.rpc.request(command, params, options)
    )
    return reply.data ?? {}
  }
  private async performStopClear(): Promise<PiRpcClearQueueResult> {
    if (this.unsupported.has('clear_queue')) {
      return { steering: [], followUp: [] }
    }
    try {
      return await this.clearQueue({ timeoutMs: 2_000 })
    } catch (error) {
      if (isPiRpcUnknownCommandError(error, 'clear_queue')) {
        this.unsupported.add('clear_queue')
      }
      return { steering: [], followUp: [] }
    }
  }
  private async optional(command: string, run: () => Promise<void>): Promise<void> {
    if (this.unsupported.has(command)) {
      return
    }
    try {
      await run()
    } catch (error) {
      if (isPiRpcUnknownCommandError(error, command)) {
        this.unsupported.add(command)
        return
      }
      throw error
    }
  }
}
