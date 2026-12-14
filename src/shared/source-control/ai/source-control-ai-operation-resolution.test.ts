import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveSourceControlAiForOperation } from './source-control-ai-operation-resolution'
import { getDefaultSourceControlAiSettings } from './settings/source-control-ai-settings'
import type { CommitMessageAiModelCapability } from './generation/commit-message-ai-types'
import type { SourceControlAiSettings } from './settings/source-control-ai-settings-types'

// A ChatGPT-account Codex listing: no gpt-5.5 or gpt-5.4-mini, which the built-in rows still carry.
const ACCOUNT_LISTING: CommitMessageAiModelCapability[] = [
  { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra' },
  { id: 'gpt-6-luna', label: 'GPT-6 Luna', isDefault: true }
]

// The 24h listing window reads the clock, so tests pin it.
const NOW = Date.UTC(2026, 10, 25, 12)

function resolvePiModel(settings: Partial<SourceControlAiSettings>): string | undefined {
  const resolved = resolveSourceControlAiForOperation({
    settings: {
      sourceControlAi: {
        ...getDefaultSourceControlAiSettings(),
        agentId: 'pi',
        discoveredModelsByAgentByHost: { local: { pi: ACCOUNT_LISTING } },
        discoveredAtByAgentByHost: { local: { pi: NOW } },
        ...settings
      }
    },
    operation: 'branchName'
  })
  return resolved.ok ? resolved.value.params.model : undefined
}

describe('resolveSourceControlAiForOperation with an account model listing', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('never runs a model the discovered listing does not list', () => {
    expect(resolvePiModel({ selectedModelByAgent: { pi: 'gpt-5.5' } })).toBe('gpt-6-luna')
    expect(
      resolvePiModel({
        selectedModelByAgent: { pi: 'gpt-6.1-terra' },
        modelOverridesByOperation: { branchName: { selectedModelByAgent: { pi: 'gpt-5.5' } } }
      })
    ).toBe('gpt-6.1-terra')
    expect(
      resolvePiModel({
        discoveredModelsByAgentByHost: {
          local: { pi: ACCOUNT_LISTING.map(({ isDefault: _isDefault, ...model }) => model) }
        }
      })
    ).toBe('gpt-6.1-terra')
  })

  it('lets an old listing block nothing, so a model added since still runs', () => {
    const dayAndAMinuteAgo = NOW - 24 * 60 * 60 * 1000 - 60_000
    expect(
      resolvePiModel({
        selectedModelByAgent: { pi: 'gpt-6.2-new' },
        discoveredAtByAgentByHost: { local: { pi: dayAndAMinuteAgo } }
      })
    ).toBe('gpt-6.2-new')
  })
})
