import { describe, expect, it } from 'vitest'
import type { AgentJournalItemBody } from '../../../shared/agent-session/journal/agent-session-journal-types'
import { BotCreateOfferRequest } from '../../../shared/rpc-contract/bots-params'
import {
  botCreateOfferBody,
  botCreateOfferOf,
  proposalCreateParams
} from '../../../shared/bots/bot-proposal'
import {
  BOT_CREATE_OFFER_COPY,
  botCreateOfferAgent
} from '../../../shared/bots/bot-create-offer-view'
import { storedItemBody } from './durable-rows/journal-storage-schema'

const stored = (body: AgentJournalItemBody): AgentJournalItemBody =>
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the storage schema parses exactly the journal body shape.
  storedItemBody.parse(JSON.parse(JSON.stringify(body))) as AgentJournalItemBody

const offer = (agent?: 'pi') => ({
  botId: 'proposer',
  offerId: 'offer-1',
  proposal: { name: 'Design critic', purpose: 'Reviews designs.', ...(agent ? { agent } : {}) },
  offeredAt: 1
})
const say = (id: keyof typeof BOT_CREATE_OFFER_COPY, values?: Record<string, unknown>) =>
  BOT_CREATE_OFFER_COPY[id].replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values?.[key]))
const proposer = { name: 'Builder', agent: 'pi' as const }
const label = (agent: string) => agent.toUpperCase()

describe('a card that names its agent', () => {
  it('reaches Create as that agent', () => {
    const body = botCreateOfferBody(offer('pi'), 'Builder')
    expect('botCreateOffer' in body).toBe(false)
    const read = botCreateOfferOf(stored(body))
    expect(read?.proposal.agent).toBe('pi')
    const runs = botCreateOfferAgent(read!.proposal, proposer, { kind: 'ready' }, label, say)
    expect(
      proposalCreateParams(read!.proposal, runs!.agent, { templatePackages: true }).agent
    ).toBe('pi')
  })

  it('is never swapped for another agent when the computer can’t run it', () => {
    const runs = botCreateOfferAgent(
      offer('pi').proposal,
      proposer,
      { kind: 'unavailable', reason: 'Not installed' },
      label,
      say
    )
    expect(runs).toMatchObject({ agent: 'pi', create: 'unavailable', label: 'Asks for PI' })
    expect(runs?.warning).toBe('Asks for PI · Not installed. Edit to pick an agent.')
    expect(
      botCreateOfferAgent(offer('pi').proposal, proposer, { kind: 'checking' }, label, say)?.create
    ).toBe('checking')
  })

  it('is refused by the host when it names no bot agent', () => {
    const request = { callerSessionId: 's', name: 'Design critic', purpose: 'Reviews designs.' }
    expect(BotCreateOfferRequest.safeParse({ ...request, agent: 'pi' }).success).toBe(true)
    expect(BotCreateOfferRequest.safeParse({ ...request, agent: 'not-an-agent' }).success).toBe(
      false
    )
  })

  it('naming an agent this build can’t draw falls back to the line, never a card on another agent', () => {
    const newer = Object.assign(botCreateOfferBody(offer('pi'), 'Builder'), {
      botCreateOfferWithAgent: { ...offer(), proposal: { ...offer().proposal, agent: 'future' } }
    })
    expect(botCreateOfferOf(newer)).toBeNull()
  })
})

describe('a card that names no agent', () => {
  it('keeps the key and text every build reads, and makes the bot on its proposer’s agent', () => {
    const body = botCreateOfferBody(offer(), 'Builder')
    expect(Object.keys(body)).toContain('botCreateOffer')
    expect(body.text).toBe(
      'Builder suggests a new bot, Design critic: Reviews designs. Create it from New bot in Orca.'
    )
    const read = botCreateOfferOf(stored(body))
    expect(botCreateOfferAgent(read!.proposal, proposer, { kind: 'checking' }, label, say)).toEqual(
      {
        agent: 'pi',
        requested: false,
        create: 'ready',
        label: 'Runs on PI, like Builder',
        warning: null
      }
    )
  })
})
