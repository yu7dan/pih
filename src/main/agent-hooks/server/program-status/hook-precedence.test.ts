import { describe, expect, it } from 'vitest'
import {
  HOOK_SILENCE_BEFORE_PROGRAM_STATUS_FALLBACK_MS,
  programStatusHookYieldEndsAt
} from './hook-precedence'
import type { EnrichedAgentHookEventPayload } from '../server-types'
import type { ParsedAgentStatusPayload } from '../../../../shared/agent-status/contracts/agent-status-types'
import type { AgentSubagentSnapshot } from '../../../../shared/agent-status/contracts/agent-status-subagent-snapshot'

function hookRow(
  agentType: string,
  state: 'working' | 'waiting' | 'done',
  receivedAt = 10_000,
  subagents?: AgentSubagentSnapshot[]
): EnrichedAgentHookEventPayload {
  return {
    paneKey: 'pane-1',
    connectionId: null,
    receivedAt,
    stateStartedAt: receivedAt,
    observation: {
      origin: 'hook',
      observedAt: receivedAt,
      authorityId: 'auth-1',
      incarnation: 1,
      revision: 1
    },
    payload: { agentType, state, prompt: 'run command', ...(subagents ? { subagents } : {}) }
  }
}

const runningChild: AgentSubagentSnapshot = { id: 'child-1', state: 'working', startedAt: 1 }
const piProgramDone: ParsedAgentStatusPayload = {
  agentType: 'pi',
  state: 'done',
  prompt: '',
  mainAgent: { state: 'done', outcome: 'success', stateStartedAt: 5_000 }
}

describe('programStatusHookYieldEndsAt', () => {
  // Pi-family extensions withhold agent_end while children run, so a held hook row lists them instead of a done lead.
  it('keeps a held pi row whose roster lists live children over a lapsed child hold', () => {
    expect(
      programStatusHookYieldEndsAt(
        hookRow('pi', 'working', 10_000, [runningChild]),
        { ...piProgramDone, agentType: 'pi' },
        undefined,
        undefined,
        true
      )
    ).toBe(Infinity)
  })

  it('keeps the silence fallback for a program-reported done and for Pi rows a lapse cannot outrank', () => {
    const fallback = 10_000 + HOOK_SILENCE_BEFORE_PROGRAM_STATUS_FALLBACK_MS
    const lapsedOver = (row: EnrichedAgentHookEventPayload, done = piProgramDone) =>
      programStatusHookYieldEndsAt(row, done, undefined, undefined, true)
    expect(
      programStatusHookYieldEndsAt(hookRow('pi', 'working', 10_000, [runningChild]), piProgramDone)
    ).toBe(fallback)
    expect(lapsedOver(hookRow('pi', 'working', 10_000, [{ ...runningChild, state: 'idle' }]))).toBe(
      fallback
    )
    expect(lapsedOver(hookRow('pi', 'waiting', 10_000, [runningChild]))).toBe(fallback)
  })
})
