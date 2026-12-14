import { describe, expect, it } from 'vitest'
import { buildAgentCatalogEntries } from './agent-catalog-entries'

describe('agent launcher order', () => {
  it('lists Pi as the only first-class agent', () => {
    expect(buildAgentCatalogEntries().map((entry) => entry.id)).toEqual(['pi'])
  })
})
