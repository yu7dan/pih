import { afterEach, expect, it, vi } from 'vitest'
import { searchAgentPickerModels } from './agent-launch-picker-search'
import type { AgentPickerEntry } from './agent-launch-picker'

// Perf contract from #57083: typing in a 2,000-model picker must stay off the full catalog.
afterEach(() => vi.restoreAllMocks())

const wide: AgentPickerEntry = {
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
    models: Array.from({ length: 2000 }, (_, i) => ({
      id: `p/model-${i}`,
      label: `Model ${i}`,
      isDefault: false,
      efforts: []
    }))
  },
  catalogRead: 'settled'
}

it('normalizes a kept catalog once, not on every keystroke', () => {
  searchAgentPickerModels([wide], 'mo')
  const split = vi.spyOn(String.prototype, 'split')
  searchAgentPickerModels([wide], 'mod')
  expect(split.mock.calls.length).toBeLessThan(20)
})

it('rejects a match that cannot displace a full list in one comparison', () => {
  searchAgentPickerModels([wide], 'model')
  const scans = vi.spyOn(Array.prototype, 'findIndex')
  searchAgentPickerModels([wide], 'model')
  expect(scans.mock.calls.length).toBeLessThan(100)
})

it('normalizes effort labels once, not on every keystroke', () => {
  const efforts = ['low', 'medium', 'high', 'xhigh'].map((value) => ({ value, label: value }))
  const piEntry: AgentPickerEntry = {
    ...wide,
    catalog: {
      origin: 'probe',
      fetchedAt: 1,
      models: Array.from({ length: 2000 }, (_, i) => ({
        id: `code-${i}`,
        label: `Code ${i}`,
        isDefault: false,
        efforts
      }))
    }
  }
  searchAgentPickerModels([piEntry], 'code high')
  const split = vi.spyOn(String.prototype, 'split')
  searchAgentPickerModels([piEntry], 'code high')
  expect(split.mock.calls.length).toBeLessThan(20)
})

const catalog = (label: string, ids: (i: number) => string) =>
  ({
    ...wide,
    label,
    catalog: {
      origin: 'probe',
      fetchedAt: 1,
      models: Array.from({ length: 2000 }, (_, i) => ({
        id: ids(i),
        label: ids(i),
        isDefault: false,
        efforts: ['low', 'medium', 'high', 'xhigh'].map((value) => ({ value, label: value }))
      }))
    }
  }) satisfies AgentPickerEntry

it('looks up only exact model words when every typed word names the agent', () => {
  const piCatalog = catalog('Pi', (i) => `gpt-${i}`)
  searchAgentPickerModels([piCatalog], 'pi')
  const scores = vi.spyOn(Array.prototype, 'includes')
  searchAgentPickerModels([piCatalog], 'pi')
  expect(scores.mock.calls.length).toBeLessThan(100)
})

it('skips levels when no level of the agent matches a typed word', () => {
  const piCatalog = catalog('Pi', (i) => `sonnet-${i}`)
  searchAgentPickerModels([piCatalog], 'son')
  const scores = vi.spyOn(Array.prototype, 'includes')
  searchAgentPickerModels([piCatalog], 'son')
  expect(scores.mock.calls.length).toBeLessThan(5000)
})

it('reads level words only once a model matches, and sums no partial match', () => {
  const piEntry: AgentPickerEntry = {
    ...wide,
    catalog: {
      origin: 'probe',
      fetchedAt: 1,
      models: Array.from({ length: 2000 }, (_, i) => ({
        id: `p/model-${i}`,
        label: `Model ${i}`,
        isDefault: false,
        efforts: [`a${i}`, `b${i}`, `c${i}`, `d${i}`].map((value) => ({ value, label: value }))
      }))
    }
  }
  searchAgentPickerModels([piEntry], 'pi')
  searchAgentPickerModels([piEntry], 'model absent')
  const prefixes = vi.spyOn(String.prototype, 'startsWith')
  searchAgentPickerModels([piEntry], 'pi')
  expect(prefixes.mock.calls.length).toBeLessThan(100)
  const sums = vi.spyOn(Array.prototype, 'reduce')
  searchAgentPickerModels([piEntry], 'model absent')
  expect(sums.mock.calls.length).toBeLessThan(10)
})
