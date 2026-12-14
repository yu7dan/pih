import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { FileWithMtime } from '../session-scanner-types'
import {
  parseMessageGraphSessionContent,
  parseMessageGraphSessionFile
} from './session-scanner-graph-parsers'

const FIXTURE = join(import.meta.dirname, '../../pi/rpc/tree/__fixtures__/pi-session-v3-tree.jsonl')

async function fixtureFile(): Promise<FileWithMtime> {
  const stats = await stat(FIXTURE)
  return {
    path: FIXTURE,
    mtimeMs: stats.mtimeMs,
    modifiedAt: stats.mtime.toISOString(),
    sizeBytes: stats.size
  }
}

describe('Pi v3 AI Vault scanner', () => {
  it('indexes the active branch while retaining raw tree totals and usage cost', async () => {
    const session = await parseMessageGraphSessionFile('pi', await fixtureFile())
    expect(session).not.toBeNull()
    expect(session).toMatchObject({
      agent: 'pi',
      sessionId: '019f0000-1111-7222-8333-444444444444',
      cwd: '/repo/app',
      title: 'Refactor auth module',
      titleKind: 'named',
      model: 'gpt-5.4',
      messageCount: 4,
      totalTokens: 52510
    })
    expect(session?.previewMessages.map((message) => [message.role, message.text])).toEqual([
      ['user', 'first prompt'],
      ['assistant', 'first answer'],
      ['system', 'Extension note'],
      ['user', 'follow up after compaction'],
      ['assistant', 'final answer']
    ])
    expect(session?.piTree).toMatchObject({
      version: 3,
      leafId: 'n1',
      entryCount: 16,
      activeEntryCount: 14,
      rootCount: 1,
      branchCount: 2,
      branchingEntryCount: 1,
      orphanedEntryCount: 0,
      rawMessageCount: 6,
      activeMessageCount: 4,
      rawTokens: 52510,
      activeTokens: 51010,
      model: 'gpt-5.4',
      thinkingLevel: 'high',
      sessionName: 'Refactor auth module',
      compactionCount: 1,
      branchSummaryCount: 1,
      contextEditCount: 1,
      customEntryCount: 1,
      customMessageCount: 1,
      usageEntryCount: 1,
      systemMessageCount: 1,
      activeCompactionCount: 1,
      activeBranchSummaryCount: 1,
      activeCompactionBoundaryId: 'a3'
    })
    expect(session?.piTree?.rawCostUsd).toBeCloseTo(0.0460935, 10)
    expect(session?.piTree?.activeCostUsd).toBeCloseTo(0.0260935, 10)
  })

  it('ignores v3 system-section entries and abandoned-branch previews', async () => {
    const lines = [
      {
        type: 'session',
        version: 3,
        id: 'system-session',
        cwd: '/repo',
        timestamp: '2026-01-01T00:00:00.000Z'
      },
      {
        type: 'message',
        id: 's',
        parentId: null,
        timestamp: '2026-01-01T00:00:01.000Z',
        message: { role: 'system', content: '', sections: { preamble: 'x' } }
      },
      {
        type: 'message',
        id: 'u1',
        parentId: 's',
        timestamp: '2026-01-01T00:00:02.000Z',
        message: { role: 'user', content: 'active question' }
      },
      {
        type: 'message',
        id: 'abandoned',
        parentId: 'u1',
        timestamp: '2026-01-01T00:00:03.000Z',
        message: { role: 'user', content: 'abandoned question' }
      },
      {
        type: 'message',
        id: 'u2',
        parentId: 'u1',
        timestamp: '2026-01-01T00:00:04.000Z',
        message: { role: 'user', content: 'active follow-up' }
      }
    ]
    const session = await parseMessageGraphSessionContent(
      'pi',
      await fixtureFile(),
      lines.map((line) => JSON.stringify(line)).join('\n'),
      'darwin'
    )
    expect(session?.messageCount).toBe(2)
    expect(session?.previewMessages.map((message) => message.text)).toEqual([
      'active question',
      'active follow-up'
    ])
    expect(session?.piTree).toMatchObject({
      rawMessageCount: 3,
      activeMessageCount: 2,
      systemMessageCount: 1,
      branchCount: 2
    })
  })
})

describe('Pi v1/v2 scanner compatibility', () => {
  it('reads v1 linear entries and resolves firstKeptEntryIndex', async () => {
    const records = [
      {
        type: 'session',
        version: 1,
        id: 'v1-session',
        cwd: '/repo',
        timestamp: '2026-01-01T00:00:00.000Z'
      },
      {
        type: 'message',
        timestamp: '2026-01-01T00:00:01.000Z',
        message: { role: 'user', content: 'v1 question' }
      },
      {
        type: 'compaction',
        timestamp: '2026-01-01T00:00:02.000Z',
        summary: 'old summary',
        firstKeptEntryIndex: 1,
        tokensBefore: 10
      },
      {
        type: 'message',
        timestamp: '2026-01-01T00:00:03.000Z',
        message: {
          role: 'assistant',
          content: [{ type: 'text', text: 'v1 answer' }],
          model: 'm1',
          usage: { input: 10, output: 5, totalTokens: 15 }
        }
      }
    ]
    const session = await parseMessageGraphSessionContent(
      'pi',
      await fixtureFile(),
      records.map((record) => JSON.stringify(record)).join('\n')
    )
    expect(session).toMatchObject({
      sessionId: 'v1-session',
      cwd: '/repo',
      title: 'v1 question',
      model: 'm1',
      messageCount: 2,
      totalTokens: 15
    })
    expect(session?.previewMessages.map((message) => message.text)).toEqual([
      'v1 question',
      'v1 answer'
    ])
    expect(session?.piTree).toMatchObject({
      version: 1,
      leafId: '#3',
      entryCount: 3,
      activeEntryCount: 3,
      branchCount: 1,
      activeCompactionBoundaryId: '#1',
      activeTokens: 15
    })
  })

  it('keeps orphaned v2 roots readable and counts only the active leaf branch', async () => {
    const records = [
      { type: 'session', version: 2, id: 'v2-session', cwd: '/repo', timestamp: 't0' },
      {
        type: 'message',
        id: 'a',
        parentId: null,
        timestamp: 't1',
        message: { role: 'user', content: 'root branch' }
      },
      {
        type: 'message',
        id: 'b',
        parentId: 'a',
        timestamp: 't2',
        message: {
          role: 'assistant',
          content: [{ type: 'text', text: 'old answer' }],
          usage: { input: 80, output: 20, totalTokens: 100 }
        }
      },
      {
        type: 'message',
        id: 'c',
        parentId: 'missing-parent',
        timestamp: 't3',
        message: { role: 'user', content: 'orphan branch question' }
      },
      {
        type: 'message',
        id: 'd',
        parentId: 'c',
        timestamp: 't4',
        message: {
          role: 'assistant',
          content: [{ type: 'text', text: 'orphan answer' }],
          usage: { input: 15, output: 5, totalTokens: 20 }
        }
      }
    ]
    const session = await parseMessageGraphSessionContent(
      'pi',
      await fixtureFile(),
      records.map((record) => JSON.stringify(record)).join('\n')
    )
    expect(session?.messageCount).toBe(2)
    expect(session?.totalTokens).toBe(120)
    expect(session?.title).toBe('orphan branch question')
    expect(session?.previewMessages.map((message) => message.text)).toEqual([
      'orphan branch question',
      'orphan answer'
    ])
    expect(session?.piTree).toMatchObject({
      version: 2,
      leafId: 'd',
      rootCount: 2,
      branchCount: 2,
      orphanedEntryCount: 1,
      rawMessageCount: 4,
      activeMessageCount: 2,
      rawTokens: 120,
      activeTokens: 20
    })
  })
})
