import { describe, expect, it } from 'vitest'
import type { AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import {
  DEFAULT_AGENT_AUTO_VALUE,
  DEFAULT_AGENT_BLANK_VALUE,
  defaultTuiAgentToSelectValue,
  resolveDefaultAgentSelectOptions,
  selectValueToDefaultTuiAgent
} from './default-agent-select-value'

const CATALOG: AgentCatalogEntry[] = [
  { id: 'pi', label: 'Claude', cmd: 'pi', homepageUrl: 'https://example.com/claude' },
  { id: 'pi', label: 'Codex', cmd: 'pi', homepageUrl: 'https://example.com/codex' },
  { id: 'grok', label: 'Grok', cmd: 'grok', homepageUrl: 'https://example.com/grok' }
]

describe('default-agent-select-value', () => {
  it('maps persisted defaultTuiAgent values to select values', () => {
    expect(defaultTuiAgentToSelectValue(null)).toBe(DEFAULT_AGENT_AUTO_VALUE)
    expect(defaultTuiAgentToSelectValue(undefined)).toBe(DEFAULT_AGENT_AUTO_VALUE)
    expect(defaultTuiAgentToSelectValue('blank')).toBe(DEFAULT_AGENT_BLANK_VALUE)
    expect(defaultTuiAgentToSelectValue('pi')).toBe('pi')
    expect(defaultTuiAgentToSelectValue('pi')).toBe('pi')
    expect(defaultTuiAgentToSelectValue('removed-agent')).toBe(DEFAULT_AGENT_AUTO_VALUE)
  })

  it('maps select values back to persisted defaultTuiAgent values', () => {
    expect(selectValueToDefaultTuiAgent(DEFAULT_AGENT_AUTO_VALUE)).toBeNull()
    expect(selectValueToDefaultTuiAgent(DEFAULT_AGENT_BLANK_VALUE)).toBe('blank')
    expect(selectValueToDefaultTuiAgent('pi')).toBe('pi')
    expect(selectValueToDefaultTuiAgent('pi')).toBe('pi')
    expect(selectValueToDefaultTuiAgent('not-an-agent')).toBeNull()
  })

  it('round-trips Auto, Blank Terminal, and agent IDs', () => {
    const values = [null, 'blank', 'pi', 'pi', 'grok'] as const
    for (const value of values) {
      expect(selectValueToDefaultTuiAgent(defaultTuiAgentToSelectValue(value))).toBe(value)
    }
  })

  it('filters disabled agents and retains an uninstalled saved default', () => {
    const installed = [CATALOG[0], CATALOG[1]]

    expect(
      resolveDefaultAgentSelectOptions({
        installedAgents: installed,
        disabledTuiAgents: ['pi'],
        savedDefault: null,
        catalog: CATALOG
      }).map((entry) => entry.id)
    ).toEqual(['pi'])

    expect(
      resolveDefaultAgentSelectOptions({
        installedAgents: installed,
        disabledTuiAgents: [],
        savedDefault: 'grok',
        catalog: CATALOG
      }).map((entry) => entry.id)
    ).toEqual(['pi', 'pi', 'grok'])

    expect(
      resolveDefaultAgentSelectOptions({
        installedAgents: installed,
        disabledTuiAgents: [],
        savedDefault: 'blank',
        catalog: CATALOG
      }).map((entry) => entry.id)
    ).toEqual(['pi', 'pi'])
  })
})
