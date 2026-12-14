import { expect, it, vi } from 'vitest'
import { resolveAgentChoiceLayers } from '../choices/agent-choice-layers'
import type * as layers from '../choices/agent-choice-layers'
import {
  AGENT_PICKER_SEARCH_LIMIT,
  searchAgentPickerModels
} from './agent-launch-picker-search'
import type { AgentPickerEntry } from './agent-launch-picker'

vi.mock('../choices/agent-choice-layers', async (actual) => {
  const real = await actual<typeof layers>()
  return { ...real, resolveAgentChoiceLayers: vi.fn(real.resolveAgentChoiceLayers) }
})

it('bounds a named agent search however wide its catalog', () => {
  const entry = (models: number): AgentPickerEntry => ({
    agent: 'pi',
    label: 'Pi',
    rows: [],
    surfaces: ['chat'],
    defaultSurface: 'chat',
    terminal: {},
    structured: {},
    catalog: {
      origin: 'probe',
      fetchedAt: 1,
      models: Array.from({ length: models }, (_, index) => ({
        id: `pi/model-${index}`,
        label: `Model ${index}`,
        isDefault: false,
        efforts: []
      }))
    },
    catalogRead: 'settled'
  })
  expect(searchAgentPickerModels([entry(200)], 'pi')).toHaveLength(AGENT_PICKER_SEARCH_LIMIT)
  expect(searchAgentPickerModels([entry(2000)], 'pi')).toHaveLength(AGENT_PICKER_SEARCH_LIMIT)
  vi.mocked(resolveAgentChoiceLayers).mockClear()
  expect(searchAgentPickerModels([entry(2000)], 'model')).toHaveLength(24)
  expect(vi.mocked(resolveAgentChoiceLayers).mock.calls.length).toBeLessThanOrEqual(
    AGENT_PICKER_SEARCH_LIMIT
  )

  const withModels = (base: AgentPickerEntry, ids: string[]): AgentPickerEntry => ({
    ...base,
    catalog: {
      origin: 'probe',
      fetchedAt: 1,
      models: ids.map((id) => ({ id, label: id, isDefault: false, efforts: [] }))
    }
  })

  const withSpecial = withModels(entry(0), [
    ...Array.from({ length: 60 }, (_, i) => `llama-${i}`),
    'code-special'
  ])
  expect(
    searchAgentPickerModels([withSpecial], 'code').some((row) => row.model.id === 'code-special')
  ).toBe(true)

  const named = withModels(entry(0), [
    ...Array.from({ length: 60 }, (_, i) => `llama-${i}`),
    'pi-special'
  ])
  expect(
    searchAgentPickerModels([named], 'pi').some((row) => row.model.id === 'pi-special')
  ).toBe(false)
})
