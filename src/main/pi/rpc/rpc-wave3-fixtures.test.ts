import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { JsonlRpcRecord } from '../../jsonl-rpc/peer'
import { JsonlRpcTimelineLane } from '../../jsonl-rpc/timeline-lane'
import { PiRpcDialogCallbacks } from './rpc-dialog-callbacks'
import type { PiRpcExtensionUiEvent } from './rpc-extension-dialogs'
import { PiRpcTurns } from './rpc-turns'

type FixtureLine = { dir: 'in' | 'out'; raw: string }

function fixtureLines(name: string): FixtureLine[] {
  return readFileSync(join(process.cwd(), 'src/main/pi/rpc/__fixtures__', name), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as FixtureLine)
}

const IDLE_STATE = {
  sessionFile: '/pi/session.jsonl',
  isStreaming: false,
  isCompacting: false,
  pendingMessageCount: 0
}

const COMPACTION_STATS = {
  sessionFile: '/pi/session.jsonl',
  sessionId: '00000000-0000-4000-8000-000000000049',
  userMessages: 3,
  assistantMessages: 3,
  toolCalls: 1,
  toolResults: 1,
  totalMessages: 8,
  tokens: { input: 1409, output: 368, cacheRead: 0, cacheWrite: 0, total: 1777 },
  cost: 0.018085,
  contextUsage: { tokens: null, contextWindow: 272000, percent: null }
}

function harness(stats: unknown = {}) {
  const transitions: unknown[] = []
  const sent: JsonlRpcRecord[] = []
  const settled: { id: string; outcome: unknown }[] = []
  const accepted: string[] = []
  const requests: string[] = []
  const lane = new JsonlRpcTimelineLane({
    sink: {
      tryAppendTransition: (transition) => {
        transitions.push(transition)
        return { accepted: true }
      }
    },
    sessionId: 'fixture-chat',
    agent: 'pi',
    generation: 'fixture',
    namespace: 'fixture-chat',
    pauseReading: () => {},
    resumeReading: () => {},
    onInputAccepted: (clientMessageId) => {
      accepted.push(clientMessageId)
    },
    onFailed: (reason) => {
      throw new Error(reason)
    }
  })
  const turns = new PiRpcTurns({
    lane,
    generation: 'fixture',
    send: async (frame) => {
      sent.push(frame)
    },
    request: async (command) => {
      requests.push(command)
      if (command === 'get_state') {
        return IDLE_STATE
      }
      if (command === 'get_session_stats') {
        return stats
      }
      return {}
    },
    settled: (id, outcome) => {
      settled.push({ id, outcome })
    },
    idle: () => {},
    showsIdleRow: () => true,
    failed: (error) => {
      throw error
    }
  })
  return { turns, lane, transitions, sent, settled, accepted, requests }
}

async function settle(): Promise<void> {
  for (let index = 0; index < 8; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('Packet A fixture smoke', () => {
  it('replays steer-followup.jsonl with explicit queue intent and queue snapshots', async () => {
    const h = harness()
    const queues: string[] = []
    let promptIndex = 0
    for (const line of fixtureLines('steer-followup.jsonl')) {
      const frame = JSON.parse(line.raw) as JsonlRpcRecord
      if (line.dir === 'in' && frame.type === 'prompt') {
        promptIndex += 1
        await h.turns.submit(`send-${promptIndex}`, promptIndex, frame)
        continue
      }
      if (line.dir === 'out') {
        h.turns.receive(frame)
        if (frame.type === 'queue_update') {
          queues.push(
            JSON.stringify({
              steering: h.turns.pendingQueue.steering.length,
              followUp: h.turns.pendingQueue.followUp.length
            })
          )
        }
      }
    }
    await settle()
    expect(h.sent).toMatchObject([
      { type: 'prompt', message: expect.stringContaining('ORIGINAL_FINISHED') },
      { type: 'prompt', streamingBehavior: 'steer' },
      { type: 'prompt', streamingBehavior: 'followUp' }
    ])
    expect(h.sent[0]).not.toHaveProperty('streamingBehavior')
    expect(h.accepted).toEqual(['send-1', 'send-2', 'send-3'])
    expect(queues).toEqual([
      '{"steering":1,"followUp":0}',
      '{"steering":1,"followUp":1}',
      '{"steering":0,"followUp":1}',
      '{"steering":0,"followUp":0}'
    ])
    expect(h.turns.pendingQueue).toEqual({ steering: [], followUp: [] })
  })

  it('replays compaction.jsonl with compaction usage and full session stats', async () => {
    const h = harness(COMPACTION_STATS)
    let promptIndex = 0
    for (const line of fixtureLines('compaction.jsonl')) {
      const frame = JSON.parse(line.raw) as JsonlRpcRecord
      if (line.dir === 'in' && frame.type === 'prompt') {
        promptIndex += 1
        await h.turns.submit(`compact-send-${promptIndex}`, promptIndex, frame)
        continue
      }
      if (line.dir === 'out') {
        h.turns.receive(frame)
      }
    }
    await settle()
    expect(h.accepted).toEqual(['compact-send-1', 'compact-send-2', 'compact-send-3'])
    expect(h.turns.context.compactionUsage).toMatchObject({
      input: 574,
      output: 317,
      totalTokens: 891,
      cost: { total: 0.01238 }
    })
    expect(h.turns.context.sessionStats).toMatchObject({
      tokens: { input: 1409, output: 368, cacheRead: 0, cacheWrite: 0, total: 1777 },
      cost: 0.018085,
      contextUsage: { tokens: null, contextWindow: 272000, percent: null }
    })
  })

  it('replays dialogs.jsonl and forwards notify as a typed event without replying', async () => {
    const h = harness()
    const events: PiRpcExtensionUiEvent[] = []
    const sent: JsonlRpcRecord[] = []
    const dialogs = new PiRpcDialogCallbacks(
      h.lane,
      async (frame) => {
        sent.push(frame)
      },
      () => {},
      null,
      () => {},
      (event) => events.push(event)
    )
    let promptIndex = 0
    for (const line of fixtureLines('dialogs.jsonl')) {
      const frame = JSON.parse(line.raw) as JsonlRpcRecord
      if (line.dir === 'in' && frame.type === 'prompt') {
        promptIndex += 1
        await h.turns.submit(`dialog-${promptIndex}`, 1, frame)
        continue
      }
      if (line.dir === 'out') {
        if (frame.type === 'extension_ui_request') {
          dialogs.receive(frame)
        } else {
          h.turns.receive(frame)
        }
      }
    }
    await settle()
    expect(events).toMatchObject([
      { type: 'notify', notifyType: 'info', message: expect.stringContaining('"choice":"Beta"') }
    ])
    expect(sent).toEqual([])
    expect(JSON.stringify(h.transitions)).toContain('"kind":"status"')
    expect(JSON.stringify(h.transitions)).toContain('"kind":"approval"')
    dialogs.close()
  })
})
