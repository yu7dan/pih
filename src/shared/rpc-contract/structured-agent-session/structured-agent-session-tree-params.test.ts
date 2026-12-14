import { describe, expect, it } from 'vitest'
import { StructuredAgentSessionTreeParams } from './structured-agent-session-tree-params'

const sessionId = 'chat-0001'

describe('StructuredAgentSessionTreeParams', () => {
  it('accepts each supported tree action', () => {
    expect(StructuredAgentSessionTreeParams.safeParse({ action: 'state', sessionId }).success).toBe(
      true
    )
    expect(
      StructuredAgentSessionTreeParams.safeParse({
        action: 'entries',
        sessionId,
        since: null
      }).success
    ).toBe(true)
    expect(
      StructuredAgentSessionTreeParams.safeParse({ action: 'forkMessages', sessionId }).success
    ).toBe(true)
    expect(
      StructuredAgentSessionTreeParams.safeParse({
        action: 'fork',
        sessionId,
        entryId: 'entry-1'
      }).success
    ).toBe(true)
    expect(StructuredAgentSessionTreeParams.safeParse({ action: 'clone', sessionId }).success).toBe(
      true
    )
    expect(
      StructuredAgentSessionTreeParams.safeParse({
        action: 'switchSession',
        sessionId,
        sessionPath: '/pi/other.jsonl'
      }).success
    ).toBe(true)
    expect(
      StructuredAgentSessionTreeParams.safeParse({
        action: 'newSession',
        sessionId,
        parentSession: '/pi/parent.jsonl'
      }).success
    ).toBe(true)
    expect(
      StructuredAgentSessionTreeParams.safeParse({
        action: 'exportHtml',
        sessionId,
        outputPath: '/tmp/out.html'
      }).success
    ).toBe(true)
    expect(
      StructuredAgentSessionTreeParams.safeParse({
        action: 'setSessionName',
        sessionId,
        name: 'Renamed'
      }).success
    ).toBe(true)
  })

  it('rejects unknown actions, unknown fields, and missing identities', () => {
    expect(
      StructuredAgentSessionTreeParams.safeParse({ action: 'delete', sessionId }).success
    ).toBe(false)
    expect(
      StructuredAgentSessionTreeParams.safeParse({ action: 'state', sessionId, extra: true })
        .success
    ).toBe(false)
    expect(StructuredAgentSessionTreeParams.safeParse({ action: 'state' }).success).toBe(false)
    expect(
      StructuredAgentSessionTreeParams.safeParse({
        action: 'fork',
        sessionId,
        entryId: ''
      }).success
    ).toBe(false)
  })
})
