import { describe, expect, it } from 'vitest'
import type { JsonlRpcRecord } from '../../jsonl-rpc/peer'
import { JsonlRpcResponseError } from '../../jsonl-rpc/peer-reply'
import { JsonlRpcTimelineLane } from '../../jsonl-rpc/timeline-lane'
import { PiRpcTurns } from './rpc-turns'

const IDLE_STATE = {
  sessionFile: '/pi/session.jsonl',
  isStreaming: false,
  isCompacting: false,
  pendingMessageCount: 0
}

function harness(
  handler: (command: string, params?: Record<string, unknown>) => unknown = () => ({})
) {
  const transitions: unknown[] = []
  const sent: JsonlRpcRecord[] = []
  const requests: { command: string; params?: Record<string, unknown> }[] = []
  const settled: { id: string; outcome: unknown }[] = []
  const lane = new JsonlRpcTimelineLane({
    sink: {
      tryAppendTransition: (transition) => {
        transitions.push(transition)
        return { accepted: true }
      }
    },
    sessionId: 'pi-turns-test',
    agent: 'pi',
    generation: 'gen-1',
    namespace: 'pi-turns-test',
    pauseReading: () => {},
    resumeReading: () => {},
    onInputAccepted: () => {},
    onFailed: (reason) => {
      throw new Error(reason)
    }
  })
  const request = async (command: string, params?: Record<string, unknown>): Promise<unknown> => {
    requests.push({ command, ...(params ? { params } : {}) })
    if (command === 'get_state') {
      return IDLE_STATE
    }
    if (command === 'get_session_stats') {
      return handler(command, params)
    }
    return handler(command, params)
  }
  const turns = new PiRpcTurns({
    lane,
    generation: 'gen-1',
    send: async (frame) => {
      sent.push(frame)
    },
    request,
    settled: (id, outcome) => {
      settled.push({ id, outcome })
    },
    idle: () => {},
    showsIdleRow: () => true,
    failed: (error) => {
      throw error
    }
  })
  return { turns, transitions, sent, requests, settled, request }
}

async function microtasks(): Promise<void> {
  for (let index = 0; index < 6; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('PiRpcTurns explicit delivery intent', () => {
  it('omits streamingBehavior when idle and steers by default only during a live turn', async () => {
    const idle = harness()
    await idle.turns.submit('idle-1', 1, { type: 'prompt', message: 'hello', images: [] })
    expect(idle.sent[0]).not.toHaveProperty('streamingBehavior')

    const live = harness()
    live.turns.receive({ type: 'agent_start' })
    await live.turns.submit('live-1', 1, { type: 'prompt', message: 'steer', images: [] })
    expect(live.sent[0]).toMatchObject({ streamingBehavior: 'steer' })
    await live.turns.submit(
      'live-2',
      2,
      { type: 'prompt', message: 'queue', images: [] },
      undefined,
      'followUp'
    )
    expect(live.sent[1]).toMatchObject({ streamingBehavior: 'followUp' })
    live.turns.end()
  })

  it('strips a recorded streamingBehavior when a prompt is sent while idle', async () => {
    const h = harness()
    await h.turns.submit('idle-2', 1, {
      type: 'prompt',
      message: 'hello',
      images: [],
      streamingBehavior: 'steer'
    })
    expect(h.sent[0]).not.toHaveProperty('streamingBehavior')
    h.turns.end()
  })
})

describe('PiRpcTurns queue snapshots and clear_queue', () => {
  it('tracks Pi queue_update frames and clears them with returned texts before abort', async () => {
    const h = harness((command) => {
      if (command === 'clear_queue') {
        return { steering: ['change direction'], followUp: ['later'] }
      }
      if (command === 'abort') {
        return {}
      }
      return {}
    })
    h.turns.receive({ type: 'agent_start' })
    h.turns.receive({
      type: 'queue_update',
      steering: ['change direction'],
      followUp: ['later']
    })
    expect(h.turns.pendingQueue).toEqual({
      steering: ['change direction'],
      followUp: ['later']
    })

    h.turns.stop()
    const aborting = h.request('abort')
    const cleared = await h.turns.stopAndClearQueue()
    await aborting
    expect(cleared).toEqual({ steering: ['change direction'], followUp: ['later'] })
    expect(h.turns.clearedQueue).toEqual(cleared)
    expect(h.turns.pendingQueue).toEqual({ steering: [], followUp: [] })
    expect(h.requests.map(({ command }) => command)).toEqual(['clear_queue', 'abort'])
    h.turns.end()
  })

  it('keeps stopping on an older Pi that does not know clear_queue', async () => {
    const h = harness((command) => {
      if (command === 'clear_queue') {
        throw new JsonlRpcResponseError('clear_queue', 'Unknown command: clear_queue')
      }
      return {}
    })
    await expect(h.turns.stopAndClearQueue()).resolves.toEqual({ steering: [], followUp: [] })
    h.turns.receive({ type: 'agent_settled' })
    await microtasks()
    h.turns.receive({ type: 'agent_start' })
    await expect(h.turns.stopAndClearQueue()).resolves.toEqual({ steering: [], followUp: [] })
    expect(h.requests.filter(({ command }) => command === 'clear_queue')).toHaveLength(1)
    h.turns.end()
  })

  it('exposes steer, follow_up and queue mode command wrappers', async () => {
    const h = harness((command) => {
      switch (command) {
        case 'steer':
        case 'follow_up':
          return {
            type: 'response',
            command,
            success: true,
            data: { disposition: 'queued' }
          }
        default:
          return { type: 'response', command, success: true }
      }
    })
    await expect(h.turns.controls.steer('go left')).resolves.toEqual({ disposition: 'queued' })
    await expect(h.turns.controls.followUp('then right')).resolves.toEqual({
      disposition: 'queued'
    })
    await h.turns.controls.setSteeringMode('all')
    await h.turns.controls.setFollowUpMode('one-at-a-time')
    expect(h.requests).toEqual([
      { command: 'steer', params: { message: 'go left' } },
      { command: 'follow_up', params: { message: 'then right' } },
      { command: 'set_steering_mode', params: { mode: 'all' } },
      { command: 'set_follow_up_mode', params: { mode: 'one-at-a-time' } }
    ])
    h.turns.end()
  })
})

describe('PiRpcTurns usage and retry handling', () => {
  it('parses compaction usage and full session stats snapshots', async () => {
    const h = harness((command) => {
      if (command === 'get_session_stats') {
        return {
          userMessages: 3,
          assistantMessages: 3,
          toolCalls: 1,
          toolResults: 1,
          totalMessages: 8,
          tokens: { input: 1409, output: 368, cacheRead: 0, cacheWrite: 0, total: 1777 },
          cost: 0.018085,
          contextUsage: { tokens: null, contextWindow: 272000, percent: null }
        }
      }
      return {}
    })
    h.turns.context.setModel({ provider: 'openai-codex', id: 'gpt-5.5', contextWindow: 272000 }, 1)
    h.turns.receive({
      type: 'compaction_end',
      reason: 'manual',
      aborted: false,
      willRetry: false,
      result: {
        estimatedTokensAfter: 559,
        tokensBefore: 329,
        usage: {
          input: 574,
          output: 317,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 891,
          cost: { input: 0.00287, output: 0.00951, cacheRead: 0, cacheWrite: 0, total: 0.01238 }
        }
      }
    })
    await microtasks()
    expect(h.turns.context.compactionUsage).toMatchObject({
      input: 574,
      output: 317,
      totalTokens: 891,
      cost: { total: 0.01238 }
    })
    expect(h.turns.context.sessionStats).toMatchObject({
      tokens: { input: 1409, output: 368, total: 1777 },
      cost: 0.018085,
      totalMessages: 8
    })
    expect(JSON.stringify(h.transitions)).toContain('"window":{"tokens":272000')
    h.turns.end()
  })

  it('treats an aborted retry as a cancellation and exposes abort/setting wrappers', async () => {
    const h = harness(() => ({ type: 'response', success: true }))
    h.turns.receive({ type: 'agent_start' })
    h.turns.receive({ type: 'auto_retry_start', attempt: 1, maxAttempts: 3, errorMessage: '529' })
    h.turns.receive({
      type: 'auto_retry_end',
      success: false,
      attempt: 1,
      finalError: 'Retry cancelled'
    })
    h.turns.receive({ type: 'agent_settled', aborted: true })
    await microtasks()
    expect(h.turns.working).toBe(false)
    expect(JSON.stringify(h.transitions)).not.toContain('error:run:')

    await h.turns.controls.setAutoCompaction(false)
    await h.turns.controls.setAutoRetry(false)
    await h.turns.controls.abortRetry()
    expect(h.turns.working).toBe(false)
    expect(h.requests.map(({ command }) => command)).toEqual([
      'get_state',
      'set_auto_compaction',
      'set_auto_retry',
      'abort_retry'
    ])
    h.turns.end()
  })

  it('ignores old Pi unknown-command refusals for optional controls', async () => {
    const h = harness((command) => {
      throw new JsonlRpcResponseError(command, `Unknown command: ${command}`)
    })
    await expect(h.turns.controls.setAutoCompaction(false)).resolves.toBeUndefined()
    await expect(h.turns.controls.setAutoRetry(false)).resolves.toBeUndefined()
    await expect(h.turns.controls.abortRetry()).resolves.toBeUndefined()
    await h.turns.controls.abortRetry()
    expect(h.requests.map(({ command }) => command)).toEqual([
      'set_auto_compaction',
      'set_auto_retry',
      'abort_retry'
    ])
    h.turns.end()
  })
})
