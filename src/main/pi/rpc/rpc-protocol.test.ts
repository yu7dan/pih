import { describe, expect, it } from 'vitest'
import { JsonlRpcResponseError } from '../../jsonl-rpc/peer-reply'
import { piRpcSessionStatsSchema } from './rpc-context-usage'
import {
  isPiRpcUnknownCommandError,
  normalizePiRpcThinkingLevel,
  piRpcClearQueueResultSchema,
  piRpcDialogSchema,
  piRpcFireAndForgetUiSchema,
  piRpcStateSchema
} from './rpc-protocol'

const STATE = {
  sessionFile: '/pi/session.jsonl',
  isStreaming: false,
  isCompacting: false
}

describe('piRpcStateSchema', () => {
  it('parses queue modes, session metadata, auto-compaction and message counts', () => {
    expect(
      piRpcStateSchema.parse({
        ...STATE,
        model: { provider: 'openai-codex', id: 'gpt-5.5', reasoning: true },
        thinkingLevel: 'medium',
        steeringMode: 'all',
        followUpMode: 'one-at-a-time',
        sessionName: 'my-feature',
        autoCompactionEnabled: true,
        messageCount: 8,
        pendingMessageCount: 2,
        futureField: { kept: true }
      })
    ).toMatchObject({
      thinkingLevel: 'medium',
      steeringMode: 'all',
      followUpMode: 'one-at-a-time',
      sessionName: 'my-feature',
      autoCompactionEnabled: true,
      messageCount: 8,
      pendingMessageCount: 2,
      futureField: { kept: true }
    })
  })

  it('normalizes Pi legacy "none" thinking level to off', () => {
    expect(piRpcStateSchema.parse({ ...STATE, thinkingLevel: 'none' }).thinkingLevel).toBe('off')
    expect(normalizePiRpcThinkingLevel('none')).toBe('off')
    expect(normalizePiRpcThinkingLevel('max')).toBe('max')
    expect(normalizePiRpcThinkingLevel('ultra')).toBeUndefined()
  })
})

describe('piRpcSessionStatsSchema', () => {
  it('parses full usage, cost, message counts and context usage', () => {
    expect(
      piRpcSessionStatsSchema.parse({
        sessionFile: '/pi/s.jsonl',
        sessionId: 'session-1',
        userMessages: 3,
        assistantMessages: 3,
        toolCalls: 1,
        toolResults: 1,
        totalMessages: 8,
        tokens: { input: 1409, output: 368, cacheRead: 0, cacheWrite: 0, total: 1777 },
        cost: 0.018085,
        contextUsage: { tokens: null, contextWindow: 272000, percent: null }
      })
    ).toMatchObject({
      tokens: { input: 1409, output: 368, cacheRead: 0, cacheWrite: 0, total: 1777 },
      cost: 0.018085,
      userMessages: 3,
      totalMessages: 8,
      contextUsage: { tokens: null, contextWindow: 272000, percent: null }
    })
  })
})

describe('Pi extension UI schemas', () => {
  it('parses every fire-and-forget method without treating it as a dialog', () => {
    for (const frame of [
      {
        type: 'extension_ui_request',
        id: 'n',
        method: 'notify',
        message: 'hi',
        notifyType: 'warning'
      },
      {
        type: 'extension_ui_request',
        id: 's',
        method: 'setStatus',
        statusKey: 'ext',
        statusText: 'run'
      },
      {
        type: 'extension_ui_request',
        id: 'w',
        method: 'setWidget',
        widgetKey: 'ext',
        widgetLines: ['a'],
        widgetPlacement: 'belowEditor'
      },
      { type: 'extension_ui_request', id: 't', method: 'setTitle', title: 'Pi' },
      { type: 'extension_ui_request', id: 'e', method: 'set_editor_text', text: 'draft' },
      { type: 'extension_ui_request', id: 'e2', method: 'setEditorText', text: 'draft' }
    ]) {
      expect(piRpcFireAndForgetUiSchema.safeParse(frame).success).toBe(true)
      expect(piRpcDialogSchema.safeParse(frame).success).toBe(true)
    }
  })

  it('accepts clear markers for setStatus and setWidget and keeps modal dialogs', () => {
    expect(
      piRpcDialogSchema.parse({
        type: 'extension_ui_request',
        id: 's',
        method: 'setStatus',
        statusKey: 'ext'
      })
    ).toMatchObject({ method: 'setStatus', statusKey: 'ext' })
    expect(
      piRpcDialogSchema.parse({
        type: 'extension_ui_request',
        id: 'w',
        method: 'setWidget',
        widgetKey: 'ext'
      })
    ).toMatchObject({ method: 'setWidget', widgetKey: 'ext' })
    expect(
      piRpcDialogSchema.parse({
        type: 'extension_ui_request',
        id: 'c',
        method: 'confirm',
        title: 'Continue?'
      })
    ).toMatchObject({ method: 'confirm', id: 'c' })
  })
})

describe('Pi queue helpers', () => {
  it('defaults missing clear_queue arrays and recognizes unknown command errors', () => {
    expect(piRpcClearQueueResultSchema.parse({})).toEqual({ steering: [], followUp: [] })
    expect(
      isPiRpcUnknownCommandError(
        new JsonlRpcResponseError('clear_queue', 'Unknown command: clear_queue'),
        'clear_queue'
      )
    ).toBe(true)
    expect(
      isPiRpcUnknownCommandError(new Error('Unknown command: clear_queue'), 'clear_queue')
    ).toBe(false)
  })
})
