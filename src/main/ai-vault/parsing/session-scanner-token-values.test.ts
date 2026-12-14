import { describe, expect, it } from 'vitest'
import { tokenTotal, usageCostTotal } from './session-scanner-token-values'

describe('Pi usage token and cost values', () => {
  it('prefers explicit totalTokens and total cost', () => {
    const usage = {
      input: 100,
      output: 50,
      cacheRead: 20,
      cacheWrite: 10,
      totalTokens: 180,
      cost: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 0.0123 }
    }
    expect(tokenTotal(usage)).toBe(180)
    expect(usageCostTotal(usage)).toBeCloseTo(0.0123, 10)
  })

  it('sums token and cost buckets when no explicit total exists', () => {
    expect(tokenTotal({ input: 1, output: 2, cacheRead: 3, cacheWrite: 4 })).toBe(10)
    expect(
      usageCostTotal({ cost: { input: 0.1, output: 0.2, cacheRead: 0.3, cacheWrite: 0.4 } })
    ).toBeCloseTo(1, 10)
    expect(usageCostTotal({ cost: 0.5 })).toBe(0.5)
    expect(usageCostTotal(undefined)).toBe(0)
  })
})
