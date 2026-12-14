import { describe, expect, it } from 'vitest'
import type { AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import {
  DEFAULT_AGENT_AUTO_VALUE,
  DEFAULT_AGENT_BLANK_VALUE,
  defaultTuiAgentToSelectValue,
  resolveDefaultAgentSelectOptions,
  selectValueToDefaultTuiAgent
} from './default-agent-select-value'

const PI_CATALOG: AgentCatalogEntry[] = [
  { id: 'pi', label: 'Pi', cmd: 'pi', homepageUrl: 'https://pi.dev' }
]

describe('default-agent-select-value', () => {
  it('maps persisted defaultTuiAgent values to select values', () => {
    expect(defaultTuiAgentToSelectValue(null)).toBe(DEFAULT_AGENT_AUTO_VALUE)
    expect(defaultTuiAgentToSelectValue(undefined)).toBe(DEFAULT_AGENT_AUTO_VALUE)
    expect(defaultTuiAgentToSelectValue('blank')).toBe(DEFAULT_AGENT_BLANK_VALUE)
    expect(defaultTuiAgentToSelectValue('pi')).toBe('pi')
    expect(defaultTuiAgentToSelectValue('removed-agent')).toBe(DEFAULT_AGENT_AUTO_VALUE)
  })

  it('maps select values back to persisted defaultTuiAgent values', () => {
    expect(selectValueToDefaultTuiAgent(DEFAULT_AGENT_AUTO_VALUE)).toBeNull()
    expect(selectValueToDefaultTuiAgent(DEFAULT_AGENT_BLANK_VALUE)).toBe('blank')
    expect(selectValueToDefaultTuiAgent('pi')).toBe('pi')
    expect(selectValueToDefaultTuiAgent('not-an-agent')).toBeNull()
  })

  it('round-trips Auto, Blank Terminal, and Pi', () => {
    const values = [null, 'blank', 'pi'] as const
    for (const value of values) {
      expect(selectValueToDefaultTuiAgent(defaultTuiAgentToSelectValue(value))).toBe(value)
    }
  })

  it('filters disabled agents and drops unknown saved defaults', () => {
    expect(
      resolveDefaultAgentSelectOptions({
        installedAgents: PI_CATALOG,
        disabledTuiAgents: ['pi'],
        savedDefault: null,
        catalog: PI_CATALOG
      }).map((entry) => entry.id)
    ).toEqual([])

    expect(
      resolveDefaultAgentSelectOptions({
        installedAgents: PI_CATALOG,
        disabledTuiAgents: [],
        savedDefault: 'removed-agent',
        catalog: PI_CATALOG
      }).map((entry) => entry.id)
    ).toEqual(['pi'])

    expect(
      resolveDefaultAgentSelectOptions({
        installedAgents: PI_CATALOG,
        disabledTuiAgents: [],
        savedDefault: 'blank',
        catalog: PI_CATALOG
      }).map((entry) => entry.id)
    ).toEqual(['pi'])
  })
})
