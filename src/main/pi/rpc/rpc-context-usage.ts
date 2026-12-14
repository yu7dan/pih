import { z } from 'zod'
import { lazyZodSchema } from '../../../shared/schema/lazy-zod-schema'
import type { ProviderTimelineEvent } from '../../native-chat/agent-session-timeline/provider-timeline-event'
import { piRpcUsageSchema, type PiRpcUsage } from './rpc-protocol'
import type { PiRpcModel } from './options/rpc-model-schema'

export const piRpcSessionStatsSchema = lazyZodSchema(() =>
  z.looseObject({
    sessionFile: z.string().optional(),
    sessionId: z.string().optional(),
    userMessages: z.number().int().nonnegative().optional(),
    assistantMessages: z.number().int().nonnegative().optional(),
    toolCalls: z.number().int().nonnegative().optional(),
    toolResults: z.number().int().nonnegative().optional(),
    totalMessages: z.number().int().nonnegative().optional(),
    tokens: z
      .object({
        input: z.number().nonnegative(),
        output: z.number().nonnegative(),
        cacheRead: z.number().nonnegative(),
        cacheWrite: z.number().nonnegative(),
        total: z.number().nonnegative()
      })
      .optional(),
    cost: z.number().nonnegative().optional(),
    contextUsage: z
      .object({
        tokens: z.number().nonnegative().nullable().optional(),
        contextWindow: z.number().positive(),
        percent: z.number().nullable().optional()
      })
      .optional()
  })
)
export type PiRpcSessionStats = z.infer<typeof piRpcSessionStatsSchema>

export const piRpcCompactionResultSchema = lazyZodSchema(() =>
  z.looseObject({
    tokensBefore: z.number().nonnegative().optional(),
    estimatedTokensAfter: z.number().nonnegative().optional(),
    usage: piRpcUsageSchema.optional()
  })
)

export class PiRpcContextUsage {
  private model?: PiRpcModel
  private compactedTokens?: number
  private sessionStatsSnapshot?: PiRpcSessionStats
  private compactionUsageSnapshot?: PiRpcUsage

  get sessionStats(): PiRpcSessionStats | undefined {
    return this.sessionStatsSnapshot
  }

  get compactionUsage(): PiRpcUsage | undefined {
    return this.compactionUsageSnapshot
  }

  compacting(): ProviderTimelineEvent[] {
    this.compactedTokens = undefined
    return [{ type: 'context.usage', usage: { used: { kind: 'unknown', capturedAt: Date.now() } } }]
  }

  compacted(result: unknown): void {
    const parsed = piRpcCompactionResultSchema.safeParse(result)
    this.compactedTokens = parsed.success ? parsed.data.estimatedTokensAfter : undefined
    const usage = parsed.success ? piRpcUsageSchema.safeParse(parsed.data.usage) : null
    if (usage?.success) {
      this.compactionUsageSnapshot = usage.data
    }
  }

  setModel(model: PiRpcModel | undefined, at: number): ProviderTimelineEvent[] {
    const changed = model?.id !== this.model?.id || model?.provider !== this.model?.provider
    this.model = model
    return model?.contextWindow && model.contextWindow > 0
      ? [
          {
            type: 'context.usage',
            usage: {
              window: { tokens: model.contextWindow, capturedAt: at },
              ...(changed ? { used: { kind: 'unknown' as const, capturedAt: at } } : {})
            }
          }
        ]
      : []
  }

  live(value: unknown, at: number): ProviderTimelineEvent[] {
    const usage = piRpcUsageSchema.safeParse(value)
    if (
      !usage.success ||
      [usage.data.input, usage.data.output, usage.data.cacheRead, usage.data.cacheWrite].every(
        (tokens) => tokens === 0
      )
    ) {
      return []
    }
    this.compactedTokens = undefined
    return [
      {
        type: 'context.usage',
        usage: {
          used: {
            kind: 'estimate',
            usage: {
              inputTokens: usage.data.input,
              outputTokens: usage.data.output,
              cacheCreationInputTokens: usage.data.cacheWrite,
              cacheReadInputTokens: usage.data.cacheRead
            },
            capturedAt: at
          }
        }
      }
    ]
  }

  stats(value: unknown, at: number): ProviderTimelineEvent[] {
    const parsed = piRpcSessionStatsSchema.safeParse(value)
    if (!parsed.success) {
      return []
    }
    this.sessionStatsSnapshot = parsed.data
    const context = parsed.data.contextUsage
    if (!context) {
      return []
    }
    return [
      {
        type: 'context.usage',
        usage: {
          window: { tokens: context.contextWindow, capturedAt: at },
          used:
            context.tokens == null
              ? this.compactedTokens === undefined
                ? { kind: 'unknown', capturedAt: at }
                : {
                    kind: 'estimate',
                    usage: {
                      inputTokens: this.compactedTokens,
                      outputTokens: 0,
                      cacheCreationInputTokens: 0,
                      cacheReadInputTokens: 0
                    },
                    capturedAt: at
                  }
              : {
                  kind: 'report',
                  model: this.model ? `${this.model.provider}/${this.model.id}` : 'unknown',
                  usedTokens: context.tokens,
                  windowTokens: context.contextWindow,
                  percentage: context.percent ?? (context.tokens / context.contextWindow) * 100,
                  categories: [],
                  capturedAt: at
                }
        }
      }
    ]
  }
}
