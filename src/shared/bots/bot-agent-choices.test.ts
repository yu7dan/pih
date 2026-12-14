import { describe, expect, it } from 'vitest'
import {
  buildNewTabAgentMenuRows,
  type NewTabAgentMenuRow
} from '../agent-launch/picker/agent-launch-picker-rows'
import type { TuiAgent } from '../agent-launch/catalog/tui-agent'
import {
  botAgentChoices,
  botHomeOffers,
  botAgentsNotRunnable,
  botNewChatAgents,
  newBotAgent,
  readyBotDefaultAgent,
  type BotAgentMenuModel
} from './bot-agent-choices'

const settled = (
  rows: NewTabAgentMenuRow[],
  detectedIds: string[] | null = rows.map((row) => row.agent)
): BotAgentMenuModel => ({ state: 'settled', rows, detection: { detectedIds } })

describe('botNewChatAgents', () => {
  it('lists only enabled agents', () => {
    const model = settled([{ kind: 'chat', agent: 'pi' }], ['pi'])
    expect(botNewChatAgents({ agent: 'pi' }, model)).toEqual([{ agent: 'pi' }])
  })

  it('leaves out agents disabled in Agent settings', () => {
    const rows = buildNewTabAgentMenuRows({
      settings: { disabledTuiAgents: ['pi'] },
      detectedOnHost: ['pi'],
      chatAgents: ['pi'],
      hostChatAnswer: () => 'yes',
      chatProgram: () => 'available'
    })
    const agents = botNewChatAgents({ agent: 'pi' }, settled(rows, ['pi']))
    expect(agents).toEqual([{ agent: 'pi', unavailable: 'not-installed' }])
  })

  it('falls back to the bot’s own agent when none is enabled', () => {
    const setupOnly = settled([{ kind: 'chat', agent: 'pi', setup: true }], [])
    expect(botNewChatAgents({ agent: 'pi' }, setupOnly)).toEqual([{ agent: 'pi' }])
    expect(botNewChatAgents({ agent: 'pi' }, settled([], null))).toEqual([
      { agent: 'pi', unavailable: 'check-failed' }
    ])
  })
})

it('offers its owner every workspace tab, and this computer’s agents', () => {
  const here = settled([{ kind: 'chat', agent: 'pi' }])
  expect(botHomeOffers({ agent: 'pi' }, here, null)).toEqual({
    agents: [{ agent: 'pi' }],
    workspaceTabs: 'all'
  })
})

it('offers a shared agent its owner’s agents and a teammate’s tabs', () => {
  const here = settled([{ kind: 'chat', agent: 'pi' }])
  const ownerAgents = [{ agent: 'pi' as const }]
  expect(botHomeOffers({ agent: 'pi' }, here, { ownerAgents })).toEqual({
    agents: [{ agent: 'pi' }],
    workspaceTabs: 'teammate'
  })
  expect(botHomeOffers({ agent: 'pi' }, here, { ownerAgents: null }).agents).toEqual([
    { agent: 'pi' }
  ])
})

describe('botAgentChoices', () => {
  it('never offers an agent the host lacks as the first choice when installed agents are required', () => {
    const setupOnly = settled([{ kind: 'chat', agent: 'pi', setup: true }], [])
    expect(botAgentChoices(setupOnly, undefined, true)).toEqual([])
    const ready = settled([{ kind: 'cli', agent: 'pi', chat: true }])
    expect(botAgentChoices(ready, undefined, true)).toEqual(['pi'])
  })
})

describe('readyBotDefaultAgent', () => {
  it('keeps a ready default, not one whose chat installs it first', () => {
    const model = settled([{ kind: 'chat', agent: 'pi' }])
    const choices = botAgentChoices(model)
    expect(newBotAgent(choices, readyBotDefaultAgent(model, 'pi'))).toBe('pi')
    const menu = (detectedOnHost: TuiAgent[]): BotAgentMenuModel =>
      settled(
        buildNewTabAgentMenuRows({
          settings: { agentDefaultSurface: 'chat' },
          detectedOnHost,
          chatAgents: ['pi'],
          hostChatAnswer: () => 'yes',
          chatProgram: (agent) => (detectedOnHost.includes(agent) ? 'available' : 'missing'),
          offerAgentSetup: true,
          hostPlatform: 'darwin'
        }),
        detectedOnHost
      )
    const piReady = menu(['pi'])
    expect(newBotAgent(botAgentChoices(piReady), readyBotDefaultAgent(piReady, 'pi'))).toBe('pi')
  })
})

describe('botAgentsNotRunnable', () => {
  it('counts an agent New bot would only install first as not installed', () => {
    const model = settled([{ kind: 'chat', agent: 'pi', setup: true }], [])
    expect(botAgentChoices(model)).toContain('pi')
    const missing = botAgentsNotRunnable(model)
    expect(missing.pi).toBe('not-installed')
  })
})
