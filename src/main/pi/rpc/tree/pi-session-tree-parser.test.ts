import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildPiSessionTreeDocument,
  buildPiSessionTreeDocumentFromLines,
  readPiSessionTreeDocument
} from './pi-session-tree-document'

const FIXTURE = join(import.meta.dirname, '__fixtures__', 'pi-session-v3-tree.jsonl')

describe('Pi session tree parser', () => {
  it('computes the active branch of the v3 branch + compaction + usage fixture', async () => {
    const document = await readPiSessionTreeDocument(FIXTURE)
    expect(document.version).toBe(3)
    expect(document.header).toMatchObject({
      id: '019f0000-1111-7222-8333-444444444444',
      cwd: '/repo/app'
    })
    expect(document.leafId).toBe('n1')
    expect(document.activeBranch.map((entry) => entry.id)).toEqual([
      'a1',
      'a2',
      'a3',
      'a4',
      'a5',
      's1',
      'c1',
      'c2',
      'c3',
      'comp',
      'u1',
      'd1',
      'd2',
      'n1'
    ])
    expect(document.activeBranch.map((entry) => entry.id)).not.toContain('b1')
    expect(document.activeBranch.find((entry) => entry.id === 'comp')?.firstKeptEntryId).toBe('a3')
    expect(document.entries).toHaveLength(16)
    expect(document.stats).toMatchObject({
      entryCount: 16,
      activeEntryCount: 14,
      rootCount: 1,
      branchCount: 2,
      branchingEntryCount: 1,
      orphanedEntryCount: 0
    })
    expect(document.roots).toHaveLength(1)
  })

  it('migrates v1 linear entries on read and resolves firstKeptEntryIndex', () => {
    const document = buildPiSessionTreeDocument([
      { type: 'session', version: 1, id: 'v1', cwd: '/repo' },
      { type: 'message', message: { role: 'user', content: 'hello' }, timestamp: 't1' },
      { type: 'compaction', summary: 'sum', firstKeptEntryIndex: 1, tokensBefore: 10 },
      { type: 'message', message: { role: 'assistant', content: 'hi' }, timestamp: 't2' }
    ])
    expect(document.version).toBe(1)
    expect(document.entries.map((entry) => entry.id)).toEqual(['#1', '#2', '#3'])
    expect(document.entries.map((entry) => entry.parentId)).toEqual([null, '#1', '#2'])
    expect(document.entries[1]?.firstKeptEntryId).toBe('#1')
    expect(document.activeBranch.map((entry) => entry.id)).toEqual(['#1', '#2', '#3'])
  })

  it('keeps orphaned roots reachable and never throws on missing entries', () => {
    const document = buildPiSessionTreeDocumentFromLines([
      JSON.stringify({ type: 'session', version: 2, id: 's', cwd: '/repo' }),
      JSON.stringify({ type: 'message', id: 'a', parentId: null, message: { role: 'user' } }),
      JSON.stringify({ type: 'message', id: 'b', parentId: 'a', message: { role: 'assistant' } }),
      'not json',
      JSON.stringify({
        type: 'message',
        id: 'c',
        parentId: 'missing-parent',
        message: { role: 'user' }
      }),
      JSON.stringify({ type: 'message', id: 'd', parentId: 'c', message: { role: 'assistant' } })
    ])
    expect(document.leafId).toBe('d')
    expect(document.activeBranch.map((entry) => entry.id)).toEqual(['c', 'd'])
    expect(document.stats).toMatchObject({ rootCount: 2, orphanedEntryCount: 1, branchCount: 2 })
    expect(document.roots.map((root) => root.entry.id)).toEqual(['a', 'c'])
  })

  it('ignores duplicate ids and malformed records', () => {
    const document = buildPiSessionTreeDocumentFromLines([
      '',
      '{',
      '[]',
      JSON.stringify({ type: 'session', version: 3, id: 's', cwd: '/repo' })
    ])
    expect(document.entries).toEqual([])
    expect(document.leafId).toBeNull()
  })
})
