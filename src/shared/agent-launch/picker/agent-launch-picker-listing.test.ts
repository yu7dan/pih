import { expect, it } from 'vitest'
import {
  agentInstallOfferCandidates,
  isAgentMenuZeroReady,
  listAgentPickerEntries
} from './agent-launch-picker-listing'
import type { AgentPickerEntry } from './agent-launch-picker'

it('lists only agents the host can launch until a search names another', () => {
  const entry = (label: string, row: AgentPickerEntry['rows'][number]): AgentPickerEntry => ({
    agent: row.agent,
    label,
    rows: [row],
    surfaces: row.kind === 'chat-unavailable' ? [] : ['chat'],
    defaultSurface: 'chat',
    terminal: {},
    structured: {},
    catalog: { origin: 'unknown' }
  })
  const notInstalled = [
    entry('Pi Setup', { kind: 'chat', agent: 'pi', setup: true }),
    entry('Pi Missing', { kind: 'chat-unavailable', agent: 'pi', reason: 'not-installed' })
  ]
  const entries = [entry('Pi', { kind: 'chat', agent: 'pi' }), ...notInstalled]
  const listed = (...args: Parameters<typeof listAgentPickerEntries>) =>
    listAgentPickerEntries(...args).map((row) => row.label)
  expect(listed(entries, '')).toEqual(['Pi'])
  expect(listed(entries, 'setup')).toEqual(['Pi Setup'])
  expect(listed(entries, ' ', 'pi')).toEqual(['Pi', 'Pi Setup'])
  expect(listed(notInstalled, '')).toEqual(['Pi Setup', 'Pi Missing'])
})

it('detects 0-ready settled menus and filters disabled install offer candidates', () => {
  expect(isAgentMenuZeroReady(undefined)).toBe(false)
  expect(isAgentMenuZeroReady({ state: 'loading' })).toBe(false)
  expect(isAgentMenuZeroReady({ state: 'settled', rows: [] })).toBe(true)
  expect(
    isAgentMenuZeroReady({
      state: 'settled',
      rows: [
        { kind: 'chat', agent: 'pi', setup: true },
        { kind: 'chat-unavailable', agent: 'pi', reason: 'not-installed' }
      ]
    })
  ).toBe(true)
  expect(
    isAgentMenuZeroReady({
      state: 'settled',
      rows: [],
      detection: { detectedIds: null, detectionFailed: true, needsServerUpdate: false }
    })
  ).toBe(false)
  expect(
    isAgentMenuZeroReady({
      state: 'settled',
      rows: [],
      detection: { detectedIds: [], detectionFailed: false, needsServerUpdate: true }
    })
  ).toBe(false)
  expect(
    isAgentMenuZeroReady({
      state: 'settled',
      rows: [{ kind: 'cli', agent: 'pi' }]
    })
  ).toBe(false)
  expect(agentInstallOfferCandidates(undefined)).toEqual(['pi'])
  expect(agentInstallOfferCandidates(['pi'])).toEqual([])
})
