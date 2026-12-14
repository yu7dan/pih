import { describe, expect, it } from 'vitest'
import { agentJournalItemKey } from '../../../../shared/agent-session/journal/agent-session-journal-item-key'
import {
  createPiHistoryImportPlan,
  piBranchInTree,
  piBranchSince,
  piHistoryEntryIdentity,
  type PiEntriesAnswer,
  type PiSessionEntry
} from './rpc-history-import'

const entry = (
  id: string,
  parentId: string | null,
  type = 'message',
  extra: Record<string, unknown> = {}
): PiSessionEntry => ({ id, parentId, type, ...extra })

function userMessage(id: string, parentId: string | null, text: string): PiSessionEntry {
  return entry(id, parentId, 'message', {
    timestamp: '2026-01-01T00:00:00.000Z',
    message: { role: 'user', content: text, timestamp: 1 }
  })
}

function assistantMessage(id: string, parentId: string | null, text: string): PiSessionEntry {
  return entry(id, parentId, 'message', {
    timestamp: '2026-01-01T00:00:01.000Z',
    message: { role: 'assistant', content: [{ type: 'text', text }], timestamp: 2 }
  })
}

const noSaved = { savedItemIds: async () => [] }
const recordIdOf = (identity: { provider: string; recordId?: string }) =>
  identity.provider === 'legacy' ? (identity.recordId ?? null) : null
const savedKey = (recordId: string) =>
  agentJournalItemKey(piHistoryEntryIdentity('/pi/session.jsonl', recordId))

describe('Pi history branch walking', () => {
  it('walks the active branch since a live claim', () => {
    const answer: PiEntriesAnswer = {
      entries: [entry('e1', null), entry('e2', 'e1'), entry('e3', 'e2')],
      leafId: 'e3'
    }
    expect(piBranchSince(answer, 'e1')?.path.map((each) => each.id)).toEqual(['e2', 'e3'])
    expect(piBranchSince(answer, 'e2')?.path.map((each) => each.id)).toEqual(['e3'])
    expect(piBranchSince(answer, 'missing')).toBeNull()
  })

  it('detects a branch switch back to a shared ancestor as a rewind', () => {
    // e3 was the old leaf; the new branch continues from shared ancestor e2.
    const answer: PiEntriesAnswer = {
      entries: [
        entry('e1', null),
        entry('e2', 'e1'),
        entry('e3', 'e2'),
        entry('e4', 'e2'),
        entry('e5', 'e4')
      ],
      leafId: 'e5'
    }
    expect(piBranchSince(answer, 'e3')).toBeNull()
    expect(piBranchInTree(answer, 'e3')).toEqual({
      path: [answer.entries[3], answer.entries[4]],
      rewound: true
    })
    expect(piBranchInTree(answer, 'e1')).toEqual({
      path: [answer.entries[1], answer.entries[3], answer.entries[4]],
      rewound: false
    })
    expect(piBranchInTree(answer, 'unknown')).toBe('unknown-claim')
  })

  it('treats orphaned parent chains as roots instead of refusing the branch', () => {
    const answer: PiEntriesAnswer = {
      entries: [
        entry('old-root', null),
        entry('old-child', 'old-root'),
        entry('orphan', 'missing-parent'),
        entry('orphan-child', 'orphan')
      ],
      leafId: 'orphan-child'
    }
    expect(piBranchSince(answer, 'old-child')).toBeNull()
    expect(piBranchInTree(answer, 'old-child')).toEqual({
      path: [answer.entries[2], answer.entries[3]],
      rewound: true
    })
    expect(piBranchInTree(answer, null)).toEqual({
      path: [answer.entries[2], answer.entries[3]],
      rewound: false
    })
  })
})

describe('Pi history catch-up import plan', () => {
  it('imports compaction summary and visible custom messages but skips v3 system sections', async () => {
    const path: PiSessionEntry[] = [
      userMessage('u1', null, 'hello'),
      entry('sys', 'u1', 'message', {
        timestamp: '2026-01-01T00:00:02.000Z',
        message: {
          role: 'system',
          content: '',
          sections: { preamble: 'You are Pi' },
          toolsAdded: [{ name: 'read' }],
          timestamp: 3
        }
      }),
      assistantMessage('a1', 'sys', 'hi'),
      entry('comp', 'a1', 'compaction', {
        timestamp: '2026-01-01T00:00:04.000Z',
        summary: 'Compacted summary',
        firstKeptEntryId: 'a1',
        tokensBefore: 50000
      }),
      entry('hidden', 'comp', 'custom_message', {
        timestamp: '2026-01-01T00:00:05.000Z',
        customType: 'hidden-ext',
        content: 'hidden',
        display: false
      }),
      entry('shown', 'hidden', 'custom_message', {
        timestamp: '2026-01-01T00:00:06.000Z',
        customType: 'shown-ext',
        content: 'visible note',
        display: true
      }),
      userMessage('u2', 'shown', 'after compaction')
    ]
    const plan = await createPiHistoryImportPlan({
      sessionFile: '/pi/session.jsonl',
      epoch: 'epoch',
      reads: noSaved,
      path,
      rewound: true,
      divider: true,
      check: () => {}
    })
    expect(plan).not.toBeNull()
    const imported = plan!.mutations.map((mutation) => ({
      recordId: 'identity' in mutation ? recordIdOf(mutation.identity) : null,
      body: mutation.kind === 'item' ? mutation.body : null
    }))
    const status = imported[0]
    expect(status?.recordId).toBe('continued-outside:u1')
    expect(status?.body).toMatchObject({ kind: 'status' })
    expect(imported.slice(1).map((item) => item.recordId)).toEqual([
      'u1',
      'a1',
      'comp',
      'shown',
      'u2'
    ])
    expect(imported.find((item) => item.recordId === 'comp')?.body).toMatchObject({
      kind: 'message',
      role: 'system',
      blocks: [{ type: 'text', text: 'Compacted summary' }]
    })
    expect(imported.find((item) => item.recordId === 'shown')?.body).toMatchObject({
      kind: 'message',
      role: 'system',
      blocks: [{ type: 'text', text: 'visible note' }]
    })
    expect(imported.some((item) => item.recordId === 'sys' || item.recordId === 'hidden')).toBe(
      false
    )
  })

  it('excludes already journaled entries and skips a plan with no new rows', async () => {
    const path: PiSessionEntry[] = [
      userMessage('u1', null, 'hello'),
      assistantMessage('a1', 'u1', 'hi')
    ]
    const saved = await createPiHistoryImportPlan({
      sessionFile: '/pi/session.jsonl',
      epoch: 'epoch',
      reads: { savedItemIds: async () => [savedKey('u1')] },
      path,
      rewound: false,
      divider: false,
      check: () => {}
    })
    expect(
      saved?.mutations.map((mutation) =>
        'identity' in mutation ? recordIdOf(mutation.identity) : null
      )
    ).toEqual(['a1'])
    const empty = await createPiHistoryImportPlan({
      sessionFile: '/pi/session.jsonl',
      epoch: 'epoch',
      reads: {
        savedItemIds: async () => [savedKey('u1'), savedKey('a1')]
      },
      path,
      rewound: false,
      divider: false,
      check: () => {}
    })
    expect(empty).toBeNull()
  })
})
