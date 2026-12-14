import { describe, expect, it } from 'vitest'
import { buildSessionTreeGraph } from './session-tree-graph'
import {
  normalizeSessionTreeActionOutcome,
  normalizeSessionTreeReadResult,
  resolveSessionTreeActions,
  sessionTreeActionErrorReason,
  sessionTreeActionParams,
  sessionTreeErrorReason,
  sessionTreeReadParams
} from './session-tree-rpc-seam'

describe('session tree RPC seam', () => {
  it('normalizes an Engine B ok envelope with capabilities and loose entries', () => {
    const result = normalizeSessionTreeReadResult({
      ok: true,
      value: {
        tree: [
          {
            entry: {
              id: 'a',
              parentId: null,
              type: 'message',
              timestamp: '2026-01-01T00:00:00.000Z',
              message: { role: 'user', content: 'Hello' },
              extra: 42
            },
            children: [
              {
                entry: {
                  id: 'b',
                  parentId: 'a',
                  type: 'message',
                  message: { role: 'assistant', content: 'Hi' }
                },
                children: [],
                label: '  checkpoint  ',
                labelTimestamp: '2026-01-01T00:00:02.000Z'
              }
            ]
          }
        ],
        leafId: 'b',
        capabilities: { version: '1.7.0', tree: true, fork: true, setLabel: false }
      }
    })
    expect(result.kind).toBe('ready')
    if (result.kind !== 'ready') {
      return
    }
    expect(result.state.leafId).toBe('b')
    expect(result.state.capabilities).toMatchObject({ tree: true, fork: true, setLabel: false })
    const graph = buildSessionTreeGraph(result.state)
    expect(graph.activePath).toEqual(['a', 'b'])
    expect(graph.rows[0].entry.extra).toBe(42)
    expect(graph.rows[1].label).toBe('checkpoint')
    expect(graph.rows[1].labelTimestamp).toBe('2026-01-01T00:00:02.000Z')
  })

  it('accepts direct state payloads and flat entries payloads', () => {
    const direct = normalizeSessionTreeReadResult({
      tree: [{ entry: { id: 'a', parentId: null, type: 'message' }, children: [] }],
      leafId: 'a'
    })
    expect(direct.kind).toBe('ready')
    if (direct.kind === 'ready') {
      expect(buildSessionTreeGraph(direct.state).activePath).toEqual(['a'])
    }
    const flat = normalizeSessionTreeReadResult({
      entries: [
        { id: 'a', parentId: null, type: 'message' },
        { id: 'b', parentId: 'a', type: 'message' },
        { parentId: 'a', type: 'message' },
        { id: 'c', parentId: 'missing', type: 'custom' }
      ],
      leafId: 'b'
    })
    expect(flat.kind).toBe('ready')
    if (flat.kind === 'ready') {
      const graph = buildSessionTreeGraph(flat.state)
      expect(graph.rows.map((row) => row.id)).toEqual(['a', 'b', 'c'])
      expect(graph.activePath).toEqual(['a', 'b'])
      expect(graph.stats.rootCount).toBe(2)
    }
  })

  it('surfaces unsupported and unreadable answers without throwing', () => {
    expect(normalizeSessionTreeReadResult({ ok: false, reason: 'unsupported' })).toMatchObject({
      kind: 'unsupported'
    })
    expect(
      normalizeSessionTreeReadResult({ ok: false, reason: 'unavailable', message: 'not live' })
    ).toEqual({ kind: 'unavailable', message: 'not live' })
    expect(normalizeSessionTreeReadResult({ ok: false, reason: 'invalid' })).toMatchObject({
      kind: 'invalid'
    })
    expect(normalizeSessionTreeReadResult(null)).toMatchObject({ kind: 'invalid' })
    expect(normalizeSessionTreeReadResult({ tree: 'nope' })).toMatchObject({ kind: 'invalid' })
    expect(
      normalizeSessionTreeReadResult({
        tree: [
          { entry: { id: '', type: 'message' }, children: [] },
          { entry: { id: 'ok', parentId: null, type: 'message' }, children: [] }
        ],
        leafId: 'ok'
      })
    ).toMatchObject({ kind: 'ready' })
  })

  it('handles deeply nested payloads iteratively', () => {
    let node: unknown = { entry: { id: 'leaf-2499', parentId: 'x', type: 'message' }, children: [] }
    for (let depth = 2498; depth >= 0; depth -= 1) {
      node = {
        entry: { id: `leaf-${depth}`, parentId: depth === 0 ? null : 'x', type: 'message' },
        children: [node]
      }
    }
    const result = normalizeSessionTreeReadResult({ tree: [node], leafId: 'leaf-2499' })
    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') {
      expect(buildSessionTreeGraph(result.state).rows).toHaveLength(2500)
    }
  })

  it('gates actions by capabilities or an explicit actions block', () => {
    expect(resolveSessionTreeActions(undefined)).toEqual({
      selectLeaf: true,
      fork: true,
      rewind: true,
      setLabel: true
    })
    expect(resolveSessionTreeActions({ tree: true, fork: false })).toEqual({
      selectLeaf: true,
      fork: false,
      rewind: true,
      setLabel: true
    })
    expect(resolveSessionTreeActions({ tree: false })).toEqual({
      selectLeaf: false,
      fork: false,
      rewind: false,
      setLabel: false
    })
    expect(resolveSessionTreeActions({ tree: true, setLeaf: false })).toMatchObject({
      selectLeaf: false
    })
    expect(
      resolveSessionTreeActions({ tree: true, fork: true }, { fork: false, setLabel: false })
    ).toMatchObject({ fork: false, setLabel: false, selectLeaf: true })
  })

  it('normalizes action outcomes and classifies unsupported errors', () => {
    expect(
      normalizeSessionTreeActionOutcome('selectLeaf', { ok: true, value: { cancelled: false } })
    ).toEqual({
      ok: true
    })
    expect(
      normalizeSessionTreeActionOutcome('fork', {
        ok: false,
        reason: 'unsupported',
        message: 'old pi'
      })
    ).toEqual({ ok: false, reason: 'unsupported', message: 'old pi' })
    expect(
      normalizeSessionTreeActionOutcome('fork', { ok: false, reason: 'unavailable' })
    ).toMatchObject({
      ok: false,
      reason: 'failed'
    })
    expect(normalizeSessionTreeActionOutcome('setLabel', { ok: true, message: 'Saved' })).toEqual({
      ok: true,
      message: 'Saved'
    })
    expect(normalizeSessionTreeActionOutcome('fork', { cancelled: true })).toEqual({
      ok: true,
      cancelled: true
    })
    expect(
      normalizeSessionTreeActionOutcome('fork', { cancelled: false, text: 'First prompt' })
    ).toEqual({
      ok: true
    })
    expect(normalizeSessionTreeActionOutcome('selectLeaf', undefined)).toEqual({ ok: true })

    expect(
      sessionTreeErrorReason(Object.assign(new Error('nope'), { code: 'method_not_found' }))
    ).toBe('unsupported')
    expect(sessionTreeErrorReason(new Error('Unknown command: get_tree'))).toBe('unsupported')
    expect(sessionTreeErrorReason(new Error('Agent did not answer in time'))).toBe('failed')
  })

  it('builds Engine B action payloads for the one sessionTree RPC', () => {
    expect(sessionTreeReadParams('s1')).toEqual({ action: 'state', sessionId: 's1' })
    expect(sessionTreeActionParams('selectLeaf', 's1', 'e1')).toEqual({
      action: 'selectLeaf',
      sessionId: 's1',
      entryId: 'e1'
    })
    expect(sessionTreeActionParams('fork', 's1', 'e1')).toEqual({
      action: 'fork',
      sessionId: 's1',
      entryId: 'e1'
    })
    expect(sessionTreeActionParams('setLabel', 's1', 'e1', 'Bookmark')).toEqual({
      action: 'setLabel',
      sessionId: 's1',
      entryId: 'e1',
      label: 'Bookmark'
    })
    expect(sessionTreeActionParams('setLabel', 's1', 'e1', null)).toEqual({
      action: 'setLabel',
      sessionId: 's1',
      entryId: 'e1',
      label: null
    })
  })

  it('treats a refused extension action as unsupported while fork stays a real failure', () => {
    const invalidArgument = Object.assign(new Error('Invalid input: expected ...'), {
      code: 'invalid_argument'
    })
    expect(sessionTreeActionErrorReason('setLabel', invalidArgument)).toBe('unsupported')
    expect(sessionTreeActionErrorReason('selectLeaf', invalidArgument)).toBe('unsupported')
    expect(sessionTreeActionErrorReason('rewind', invalidArgument)).toBe('unsupported')
    expect(sessionTreeActionErrorReason('fork', invalidArgument)).toBe('failed')
    expect(sessionTreeActionErrorReason('setLabel', new Error('Agent timed out'))).toBe('failed')
  })

  it('normalizes Engine B action envelopes with the action discriminator', () => {
    expect(
      normalizeSessionTreeActionOutcome('fork', {
        ok: true,
        action: 'fork',
        value: { cancelled: false, text: 'First prompt' }
      })
    ).toEqual({ ok: true })
    expect(
      normalizeSessionTreeActionOutcome('selectLeaf', {
        ok: true,
        action: 'setSessionName',
        value: { name: 'x' }
      })
    ).toEqual({ ok: true })
    expect(normalizeSessionTreeReadResult({ ok: false, reason: 'not-live' })).toEqual({
      kind: 'unavailable',
      message: expect.any(String)
    })
  })
})
