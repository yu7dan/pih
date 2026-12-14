import { z } from 'zod'
import type { JsonlRpcRecord } from '../../jsonl-rpc/peer'
import { JsonlRpcResponseError } from '../../jsonl-rpc/peer-reply'
import { lazyZodSchema } from '../../../shared/schema/lazy-zod-schema'
import { PI_THINKING_LEVELS } from '../../../shared/agent-session/options/reconciliation/structured-agent-session-effective-effort'

import { piRpcModelSchema } from './options/rpc-model-schema'

export const PI_RPC_THINKING_LEVELS = PI_THINKING_LEVELS
export type PiRpcThinkingLevel = (typeof PI_RPC_THINKING_LEVELS)[number]

export function normalizePiRpcThinkingLevel(value: unknown): PiRpcThinkingLevel | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  const normalized = value === 'none' ? 'off' : value
  return PI_RPC_THINKING_LEVELS.find((level) => level === normalized)
}

export const piRpcThinkingLevelSchema = lazyZodSchema(() =>
  z.preprocess((value) => (value === 'none' ? 'off' : value), z.enum(PI_RPC_THINKING_LEVELS))
)

export const PI_RPC_QUEUE_MODES = ['all', 'one-at-a-time'] as const
export type PiRpcQueueMode = (typeof PI_RPC_QUEUE_MODES)[number]
export const piRpcQueueModeSchema = lazyZodSchema(() => z.enum(PI_RPC_QUEUE_MODES))

export const piRpcStateSchema = lazyZodSchema(() =>
  z.looseObject({
    model: piRpcModelSchema.nullish(),
    thinkingLevel: piRpcThinkingLevelSchema.optional(),
    sessionFile: z.string().min(1),
    sessionId: z.string().optional(),
    sessionName: z.string().nullish(),
    isStreaming: z.boolean(),
    isCompacting: z.boolean(),
    steeringMode: piRpcQueueModeSchema.optional(),
    followUpMode: piRpcQueueModeSchema.optional(),
    autoCompactionEnabled: z.boolean().optional(),
    messageCount: z.number().int().nonnegative().optional(),
    pendingMessageCount: z.number().int().nonnegative().optional()
  })
)
export type PiRpcState = z.infer<typeof piRpcStateSchema>

export const piRpcBashResultSchema = lazyZodSchema(() =>
  z.object({
    output: z.string(),
    exitCode: z.number().int().nullable(),
    cancelled: z.boolean(),
    truncated: z.boolean(),
    fullOutputPath: z.string().optional(),
    fullOutputError: z.string().optional()
  })
)
export type PiRpcBashResult = z.infer<typeof piRpcBashResultSchema>

export function piRpcIdle(state: PiRpcState): boolean {
  return !state.isStreaming && !state.isCompacting && (state.pendingMessageCount ?? 0) === 0
}

export const piRpcContentSchema = lazyZodSchema(() =>
  z.looseObject({
    type: z.string(),
    text: z.string().optional(),
    thinking: z.string().optional()
  })
)
export const piRpcUsageCostSchema = lazyZodSchema(() =>
  z.object({
    input: z.number().nonnegative(),
    output: z.number().nonnegative(),
    cacheRead: z.number().nonnegative(),
    cacheWrite: z.number().nonnegative(),
    total: z.number().nonnegative()
  })
)
export const piRpcUsageSchema = lazyZodSchema(() =>
  z.object({
    input: z.number().nonnegative(),
    output: z.number().nonnegative(),
    cacheRead: z.number().nonnegative(),
    cacheWrite: z.number().nonnegative(),
    totalTokens: z.number().nonnegative().optional(),
    cost: piRpcUsageCostSchema.optional()
  })
)
export type PiRpcUsage = z.infer<typeof piRpcUsageSchema>

export const piRpcMessageSchema = lazyZodSchema(() =>
  z.looseObject({
    role: z.string(),
    content: z.union([z.string(), z.array(piRpcContentSchema)]),
    stopReason: z.string().optional(),
    errorMessage: z.string().optional(),
    usage: piRpcUsageSchema.optional(),
    timestamp: z.number().optional()
  })
)
export type PiRpcMessage = z.infer<typeof piRpcMessageSchema>
export const piRpcMessageEventSchema = lazyZodSchema(() =>
  z.object({
    type: z.enum(['message_start', 'message_update', 'message_end']),
    message: piRpcMessageSchema.optional(),
    usage: piRpcUsageSchema.optional(),
    assistantMessageEvent: z
      .looseObject({
        type: z.string(),
        delta: z.string().optional(),
        contentIndex: z.number().int().nonnegative().optional(),
        partial: piRpcMessageSchema.optional()
      })
      .optional()
  })
)
export type PiRpcMessageEvent = z.infer<typeof piRpcMessageEventSchema>

// The chat never shows these payloads; only their lifecycle step matters.
const LIFECYCLE_ONLY_EVENTS: ReadonlySet<string> = new Set([
  'turn_end',
  'agent_end',
  'compaction_end',
  'auto_compaction_end'
])

// Pi writes these fields before the payload, so they survive in an oversized record's prefix.
const SKIPPED_TOOL_HEAD =
  /^\{"type":"tool_execution_(?:start|update|end)","toolCallId":"([^"\\]+)","toolName":"([^"\\]+)"/
const SKIPPED_MESSAGE_HEAD = /^\{"type":"message_(?:start|end)","message":\{"role":"([A-Za-z]+)"/
const SKIPPED_RETRY_END_HEAD = /^\{"type":"auto_retry_end","success":(true|false)[,}]/

/** What an event over the line limit still applies without its payload, and whether the chat lost content. */
export function piRpcSkippedEvent(
  type: string,
  prefix: string
): { head: JsonlRpcRecord | null; contentLost: boolean } {
  if (LIFECYCLE_ONLY_EVENTS.has(type)) {
    return { head: { type }, contentLost: false }
  }
  const tool = SKIPPED_TOOL_HEAD.exec(prefix)
  const role = SKIPPED_MESSAGE_HEAD.exec(prefix)?.[1]
  const retry = SKIPPED_RETRY_END_HEAD.exec(prefix)?.[1]
  // An oversized tool result is content, not a short error, so an ended call closes as completed.
  const head = tool
    ? { type, toolCallId: tool[1], toolName: tool[2] }
    : role
      ? { type, message: { role, content: [] } }
      : retry
        ? { type, success: retry === 'true' }
        : type === 'message_update' || type === 'auto_retry_start'
          ? { type }
          : null
  return { head, contentLost: true }
}

export const piRpcToolEventSchema = lazyZodSchema(() =>
  z.object({
    type: z.enum(['tool_execution_start', 'tool_execution_update', 'tool_execution_end']),
    toolCallId: z.string(),
    toolName: z.string(),
    args: z.unknown().optional(),
    partialResult: z.unknown().optional(),
    result: z.unknown().optional(),
    isError: z.boolean().optional()
  })
)
export type PiRpcToolEvent = z.infer<typeof piRpcToolEventSchema>

export const piRpcPromptReplySchema = lazyZodSchema(() =>
  z.object({
    type: z.literal('response'),
    command: z.literal('prompt'),
    success: z.boolean(),
    error: z.string().optional(),
    data: z
      .object({
        disposition: z.enum(['started', 'queued', 'handled']).optional(),
        agentInvoked: z.boolean().optional()
      })
      .optional()
  })
)

export const piRpcPromptDispositionSchema = lazyZodSchema(() =>
  z.object({
    disposition: z.enum(['started', 'queued', 'handled']).optional(),
    agentInvoked: z.boolean().optional()
  })
)
export type PiRpcPromptDisposition = z.infer<typeof piRpcPromptDispositionSchema>
export type PiRpcDeliveryIntent = 'steer' | 'followUp'

export const piRpcQueueCommandReplySchema = lazyZodSchema(() =>
  z.object({
    type: z.literal('response'),
    command: z.enum(['prompt', 'steer', 'follow_up']),
    success: z.literal(true),
    data: piRpcPromptDispositionSchema.optional()
  })
)

export const piRpcQueueUpdateSchema = lazyZodSchema(() =>
  z.object({
    type: z.literal('queue_update'),
    steering: z.array(z.string()),
    followUp: z.array(z.string())
  })
)
export type PiRpcQueueSnapshot = { steering: readonly string[]; followUp: readonly string[] }

export const piRpcClearQueueResultSchema = lazyZodSchema(() =>
  z.object({
    steering: z.array(z.string()).default([]),
    followUp: z.array(z.string()).default([])
  })
)
export type PiRpcClearQueueResult = z.infer<typeof piRpcClearQueueResultSchema>

export type PiRpcRequester = {
  request(
    command: string,
    params?: Record<string, unknown>,
    options?: { timeoutMs?: number | null }
  ): Promise<unknown>
}
export type PiRpcRequestOptions = { timeoutMs?: number | null }
export type PiRpcPromptImage = { type: 'image'; data: string; mimeType: string }

export function isPiRpcUnknownCommandError(error: unknown, command: string): boolean {
  return (
    error instanceof JsonlRpcResponseError &&
    error.command === command &&
    /\bunknown command\b/i.test(error.message)
  )
}

export const piRpcAvailableThinkingLevelsSchema = lazyZodSchema(() =>
  z.object({ levels: z.array(z.string()) })
)

export const piRpcCycleThinkingLevelResultSchema = lazyZodSchema(() =>
  z
    .object({
      level: piRpcThinkingLevelSchema
    })
    .nullish()
)
export type PiRpcCycleThinkingLevelResult = z.infer<typeof piRpcCycleThinkingLevelResultSchema>

export const piRpcCycleModelResultSchema = lazyZodSchema(() =>
  z
    .object({
      model: piRpcModelSchema,
      thinkingLevel: piRpcThinkingLevelSchema.optional(),
      isScoped: z.boolean().optional()
    })
    .nullish()
)
export type PiRpcCycleModelResult = z.infer<typeof piRpcCycleModelResultSchema>

export {
  piRpcDialogSchema,
  piRpcExtensionUiRequestSchema,
  piRpcFireAndForgetUiSchema,
  piRpcModalDialogSchema,
  type PiRpcDialog,
  type PiRpcFireAndForgetUi,
  type PiRpcModalDialog
} from './rpc-extension-dialogs'
