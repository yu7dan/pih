import { describe, expect, it } from 'vitest'
import { JsonlRpcResponseError } from '../../../jsonl-rpc/peer-reply'
import {
  applyPiRpcOptionAction,
  applyPiRpcSessionOption,
  type PiRpcOptionProof,
  readPiRpcSessionOptions
} from './rpc-options'
import {
  piRpcStaticThinkingLevels,
  readPiRpcModelOptions,
  type PiRpcRequester
} from './rpc-model-options'

const MODEL = (provider: string, id: string, extra: Record<string, unknown> = {}) => ({
  id,
  provider,
  name: id,
  reasoning: true,
  contextWindow: 128000,
  ...extra
})

function requester(
  handler: (
    command: string,
    params?: Record<string, unknown>,
    options?: { timeoutMs?: number | null }
  ) => unknown
): PiRpcRequester & { commands: string[] } {
  const commands: string[] = []
  return {
    commands,
    request: async (command, params, options) => {
      commands.push(command)
      return handler(command, params, options)
    }
  }
}

describe('Pi thinking level and model projection', () => {
  it('reads get_available_thinking_levels for the selected model and marks it current', async () => {
    const rpc = requester((command) => {
      if (command === 'get_state') {
        return {
          model: MODEL('openai-codex', 'gpt-5.5'),
          thinkingLevel: 'none',
          isStreaming: false,
          isCompacting: false,
          sessionFile: '/pi/s.jsonl'
        }
      }
      if (command === 'get_available_thinking_levels') {
        return { levels: ['off', 'minimal', 'low', 'high'] }
      }
      if (command === 'get_available_models') {
        return {
          models: [MODEL('openai-codex', 'gpt-5.5'), MODEL('anthropic', 'sonnet')]
        }
      }
      throw new Error(`unexpected ${command}`)
    })
    const result = await readPiRpcSessionOptions(rpc)
    expect(rpc.commands).toEqual([
      'get_state',
      'get_available_thinking_levels',
      'get_available_models'
    ])
    expect(result.current).toMatchObject({
      model: 'openai-codex/gpt-5.5',
      effort: 'off',
      confirmed: ['model', 'effort']
    })
    expect(result.models.find((model) => model.id === 'openai-codex/gpt-5.5')).toMatchObject({
      isDefault: true,
      efforts: [
        { value: 'off', label: 'off' },
        { value: 'minimal', label: 'minimal' },
        { value: 'low', label: 'low' },
        { value: 'high', label: 'high' }
      ]
    })
    expect(result.models.find((model) => model.id === 'anthropic/sonnet')).toMatchObject({
      isDefault: false,
      efforts: [
        { value: 'off', label: 'off' },
        { value: 'minimal', label: 'minimal' },
        { value: 'low', label: 'low' },
        { value: 'medium', label: 'medium' },
        { value: 'high', label: 'high' }
      ]
    })
  })

  it('falls back to the static thinkingLevelMap when Pi lacks the thinking-level command', async () => {
    const rpc = requester((command) => {
      if (command === 'get_state') {
        return {
          model: MODEL('openai-codex', 'gpt-5.5', {
            thinkingLevelMap: { off: null, minimal: 'low', xhigh: 'xhigh', max: 'max' }
          }),
          thinkingLevel: 'medium',
          isStreaming: false,
          isCompacting: false,
          sessionFile: '/pi/s.jsonl'
        }
      }
      if (command === 'get_available_thinking_levels') {
        throw new JsonlRpcResponseError(
          'get_available_thinking_levels',
          'Unknown command: get_available_thinking_levels'
        )
      }
      if (command === 'get_available_models') {
        return {
          models: [
            MODEL('openai-codex', 'gpt-5.5', {
              thinkingLevelMap: { off: null, minimal: 'low', xhigh: 'xhigh', max: 'max' }
            })
          ]
        }
      }
      throw new Error(`unexpected ${command}`)
    })
    const result = await readPiRpcSessionOptions(rpc)
    expect(result.models[0]?.efforts.map((choice) => choice.value)).toEqual([
      'minimal',
      'low',
      'medium',
      'high',
      'xhigh',
      'max'
    ])
  })

  it('honors full static thinkingLevelMap rules', () => {
    expect(piRpcStaticThinkingLevels({ reasoning: false })).toEqual([])
    expect(piRpcStaticThinkingLevels({ reasoning: true })).toEqual([
      'off',
      'minimal',
      'low',
      'medium',
      'high'
    ])
    expect(
      piRpcStaticThinkingLevels({
        reasoning: true,
        thinkingLevelMap: { off: 'none', xhigh: null, max: 'max', minimal: null }
      })
    ).toEqual(['off', 'low', 'medium', 'high', 'max'])
  })

  it('accepts a selected model from model options without gating older Pi', async () => {
    const rpc = requester((command) => {
      if (command === 'get_available_models') {
        return { models: [MODEL('openai-codex', 'gpt-5.5')] }
      }
      throw new Error(`unexpected ${command}`)
    })
    const models = await readPiRpcModelOptions(rpc, {
      current: { provider: 'openai-codex', id: 'gpt-5.5' }
    })
    expect(models).toEqual([
      {
        id: 'openai-codex/gpt-5.5',
        label: 'gpt-5.5',
        isDefault: true,
        efforts: [
          { value: 'off', label: 'off' },
          { value: 'minimal', label: 'minimal' },
          { value: 'low', label: 'low' },
          { value: 'medium', label: 'medium' },
          { value: 'high', label: 'high' }
        ]
      }
    ])
  })
})

describe('Pi option actions', () => {
  it('cycles thinking level and model, updating selected values and proof', async () => {
    const rpc = requester((command) => {
      if (command === 'cycle_thinking_level') {
        return { level: 'high' }
      }
      if (command === 'cycle_model') {
        return {
          model: MODEL('anthropic', 'sonnet'),
          thinkingLevel: 'low',
          isScoped: false
        }
      }
      throw new Error(`unexpected ${command}`)
    })
    const selected = new Map([['model', 'openai-codex/gpt-5.5']])
    const proof: PiRpcOptionProof = { current: new Map(), writes: new Map() }
    await expect(
      applyPiRpcSessionOption(rpc, selected, 'cycleThinkingLevel', '', {}, proof)
    ).resolves.toEqual({
      model: 'openai-codex/gpt-5.5',
      effort: 'high'
    })
    expect(proof.current.get('effort')).toBe('high')
    await expect(applyPiRpcOptionAction(rpc, selected, 'cycleModel', {}, proof)).resolves.toEqual({
      model: 'anthropic/sonnet',
      effort: 'low'
    })
    expect(proof.current.get('model')).toBe('anthropic/sonnet')
    expect(proof.current.get('effort')).toBe('low')
    expect(rpc.commands).toEqual(['cycle_thinking_level', 'cycle_model'])
  })

  it('propagates an old Pi unknown-command refusal to action callers', async () => {
    const rpc = requester(() => {
      throw new JsonlRpcResponseError('cycle_model', 'Unknown command: cycle_model')
    })
    await expect(applyPiRpcOptionAction(rpc, new Map(), 'cycleModel')).rejects.toBeInstanceOf(
      JsonlRpcResponseError
    )
  })
})
