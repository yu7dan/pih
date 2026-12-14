import { describe, expect, it } from 'vitest'
import type { Bot } from '../../../../shared/bot-types'
import { findMatchingTabAgentLaunchOptions } from '../tab-bar/create-entry/tab-agent-launch-options'
import { buildBotNewChatSearchOptions } from './bot-new-chat-search-options'

const bot: Bot = {
  id: 'release-helper',
  name: 'Release helper',
  hostId: 'local',
  folder: 'release-helper',
  folderWorkspaceId: 'fw-release-helper',
  agent: 'pi',
  avatar: null,
  paused: false,
  notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
  members: [],
  slack: null,
  linear: null,
  github: null,
  chatSessionId: 'release-helper-chat',
  createdAt: 0,
  updatedAt: 0
}

const options = buildBotNewChatSearchOptions(bot, [
  { agent: 'pi' },
  { agent: 'pi', unavailable: 'not-on-host' }
])

const search = (query: string): string[] =>
  findMatchingTabAgentLaunchOptions(query, options).map((option) => option.label)

describe('buildBotNewChatSearchOptions', () => {
  it('finds the Pi side chats on the agent typed', () => {
    expect(search('pi')).toEqual(['New Pi Chat', 'New Pi Chat'])
    expect(search('new pi')).toEqual(['New Pi Chat', 'New Pi Chat'])
    // One keystroke is too little to pick an agent, as in any other workspace.
    expect(search('p')).toEqual([])
  })

  it('never matches the Home Chat on the bot’s own agent', () => {
    expect(search('pi')).not.toContain('New Home Chat')
  })

  it('finds the Home Chat by its own name', () => {
    expect(search('home')).toEqual(['New Home Chat'])
    expect(search('new home chat')).toEqual(['New Home Chat'])
  })

  it('finds nothing for a word no chat has', () => {
    expect(search('readme')).toEqual([])
  })

  it('launches through the bot and says why a chat cannot start', () => {
    const [home, side, unavailable] = options
    expect(home?.botChat).toEqual({ bot, agent: 'pi', home: true })
    expect(side?.botChat).toEqual({ bot, agent: 'pi', home: false })
    expect(unavailable).toMatchObject({ disabled: true, botChat: { agent: 'pi', home: false } })
    expect(unavailable?.reason).toBeTruthy()
  })
})
