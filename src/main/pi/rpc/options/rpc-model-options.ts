import { z } from 'zod'
import { lazyZodSchema } from '../../../../shared/schema/lazy-zod-schema'
import { PI_THINKING_LEVELS } from '../../../../shared/agent-session/options/reconciliation/structured-agent-session-effective-effort'
import type { AgentSessionOptionsResult } from '../../../../shared/agent-session/options/protocol/agent-session-options-result'
import { isPiModelOptionId } from '../../../../shared/agent-session/options/catalog-providers/agent-session-option-catalog-pi'
import { waitForPromiseWithSignal } from '../../../../shared/concurrency/abort-signal-reason'
import {
  normalizePiRpcThinkingLevel,
  piRpcAvailableThinkingLevelsSchema,
  piRpcCycleModelResultSchema,
  piRpcCycleThinkingLevelResultSchema,
  type PiRpcRequester,
  type PiRpcThinkingLevel
} from '../rpc-protocol'
import { piRpcModelSchema, type PiRpcModel } from './rpc-model-schema'

export type { PiRpcRequester } from '../rpc-protocol'

export const modelSchema = lazyZodSchema(() =>
  piRpcModelSchema.safeExtend({
    provider: z.string().min(1),
    id: z.string().min(1)
  })
)
const modelsSchema = lazyZodSchema(() => z.object({ models: z.array(modelSchema) }))

export type PiRpcOptionWrite = { pending: boolean }
export type PiRpcOptionProof = {
  current: Map<string, string>
  writes: Map<string, PiRpcOptionWrite>
}

export type PiRpcModelReadOptions = {
  timeoutMs?: number | null
  current?: { provider: string; id: string } | null
  thinkingLevels?: readonly PiRpcThinkingLevel[]
}

export function piModelOptionId(provider: string, modelId: string): string {
  if (!provider || !modelId || provider.includes('/')) {
    throw new Error('Pi model requires an explicit provider and model ID')
  }
  return `${provider}/${modelId}`
}

export function parsePiModelOptionId(value: string): { provider: string; modelId: string } {
  if (!isPiModelOptionId(value)) {
    throw new Error('Pi model requires an explicit provider and model ID')
  }
  const slash = value.indexOf('/')
  return { provider: value.slice(0, slash), modelId: value.slice(slash + 1) }
}

/** Pi's static map fallback: null hides a level, omitted xhigh/max stay opt-in. */
export function piRpcStaticThinkingLevels(
  model: Pick<PiRpcModel, 'reasoning' | 'thinkingLevelMap'>
): PiRpcThinkingLevel[] {
  if (model.reasoning !== true) {
    return []
  }
  return PI_THINKING_LEVELS.filter((level) => {
    const mapped = model.thinkingLevelMap?.[level]
    if (mapped === null) {
      return false
    }
    return (level !== 'xhigh' && level !== 'max') || mapped !== undefined
  })
}

export function piRpcThinkingLevelEfforts(
  levels: readonly PiRpcThinkingLevel[]
): AgentSessionOptionsResult['models'][number]['efforts'] {
  const visible = levels.length === 1 && levels[0] === 'off' ? [] : levels
  return visible.map((level) => ({ value: level, label: level }))
}

export function projectPiRpcModelCurrent(
  models: AgentSessionOptionsResult['models'],
  current: { provider: string; id: string } | null | undefined,
  thinkingLevels?: readonly PiRpcThinkingLevel[]
): AgentSessionOptionsResult['models'] {
  const selected = current ? piModelOptionId(current.provider, current.id) : undefined
  return models.map((model) => {
    const matched = model.id === selected
    return {
      ...model,
      isDefault: matched,
      ...(matched && thinkingLevels ? { efforts: piRpcThinkingLevelEfforts(thinkingLevels) } : {})
    }
  })
}

export async function readPiRpcThinkingLevels(
  rpc: PiRpcRequester,
  options?: { timeoutMs?: number | null }
): Promise<PiRpcThinkingLevel[] | undefined> {
  try {
    const parsed = piRpcAvailableThinkingLevelsSchema.parse(
      await rpc.request('get_available_thinking_levels', {}, options)
    )
    const levels = parsed.levels.flatMap((raw) => {
      const level = normalizePiRpcThinkingLevel(raw)
      return level ? [level] : []
    })
    return [...new Set(levels)]
  } catch {
    return undefined
  }
}

/** Native inventory projection shared by running chats and the pre-session catalog. */
export async function readPiRpcModelOptions(
  rpc: PiRpcRequester,
  options?: PiRpcModelReadOptions
): Promise<AgentSessionOptionsResult['models']> {
  const models = modelsSchema.parse(
    await rpc.request('get_available_models', undefined, options)
  ).models
  return projectPiRpcModelCurrent(
    models.map((model) => {
      const id = piModelOptionId(model.provider, model.id)
      return {
        id,
        label: model.name || id,
        isDefault: false,
        efforts: piRpcThinkingLevelEfforts(piRpcStaticThinkingLevels(model))
      }
    }),
    options?.current,
    options?.thinkingLevels
  )
}

export async function piRpcCycleThinkingLevel(
  rpc: PiRpcRequester,
  options?: { timeoutMs?: number | null }
): Promise<{ level?: PiRpcThinkingLevel } | null> {
  const parsed = piRpcCycleThinkingLevelResultSchema.parse(
    await rpc.request('cycle_thinking_level', {}, options)
  )
  return parsed ? { level: parsed.level } : null
}

export async function piRpcCycleModel(
  rpc: PiRpcRequester,
  options?: { timeoutMs?: number | null }
): Promise<{
  model?: { provider: string; id: string }
  thinkingLevel?: PiRpcThinkingLevel
} | null> {
  const parsed = piRpcCycleModelResultSchema.parse(await rpc.request('cycle_model', {}, options))
  return parsed
    ? {
        ...(parsed.model
          ? { model: { provider: parsed.model.provider, id: parsed.model.id } }
          : {}),
        ...(parsed.thinkingLevel ? { thinkingLevel: parsed.thinkingLevel } : {})
      }
    : null
}

export const PI_RPC_OPTION_ACTIONS = {
  cycleModel: 'cycle_model',
  cycleThinkingLevel: 'cycle_thinking_level'
} as const
export type PiRpcOptionAction = keyof typeof PI_RPC_OPTION_ACTIONS

export async function applyPiRpcOptionAction(
  rpc: PiRpcRequester,
  selected: Map<string, string>,
  action: PiRpcOptionAction,
  options: { timeoutMs?: number | null; signal?: AbortSignal } = {},
  proof?: PiRpcOptionProof
): Promise<Readonly<Record<string, string>>> {
  options.signal?.throwIfAborted()
  const affected = action === 'cycleModel' ? (['model', 'effort'] as const) : (['effort'] as const)
  const token = { pending: true }
  for (const key of affected) {
    proof?.writes.set(key, token)
    proof?.current.delete(key)
  }
  try {
    if (action === 'cycleModel') {
      const result = await waitForPromiseWithSignal(
        piRpcCycleModel(rpc, { timeoutMs: options.timeoutMs }),
        options.signal
      )
      if (proof && affected.some((key) => proof.writes.get(key) !== token)) {
        throw new Error('Pi option write was superseded')
      }
      if (result?.model) {
        const model = piModelOptionId(result.model.provider, result.model.id)
        selected.set('model', model)
        proof?.current.set('model', model)
      }
      const level = normalizePiRpcThinkingLevel(result?.thinkingLevel)
      if (level) {
        selected.set('effort', level)
        proof?.current.set('effort', level)
      }
    } else {
      const result = await waitForPromiseWithSignal(
        piRpcCycleThinkingLevel(rpc, { timeoutMs: options.timeoutMs }),
        options.signal
      )
      if (proof && proof.writes.get('effort') !== token) {
        throw new Error('Pi option write was superseded')
      }
      const level = normalizePiRpcThinkingLevel(result?.level)
      if (level) {
        selected.set('effort', level)
        proof?.current.set('effort', level)
      }
    }
    return Object.fromEntries(selected)
  } finally {
    const settled = { pending: false }
    for (const [key, write] of proof?.writes ?? []) {
      if (write === token) {
        proof?.writes.set(key, settled)
      }
    }
  }
}
