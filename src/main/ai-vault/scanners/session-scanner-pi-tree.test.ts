import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isolatedScanRoots } from '../scanner-fixtures/session-scanner-test-fixtures'
import { parseAiVaultListResult } from '../listing/session-list-result-validation'
import { scanAiVaultSessions } from '../session-scanner'
import type { PiAiVaultSession } from './session-scanner-graph-parsers'

const FIXTURE_DIR = join(import.meta.dirname, '../../pi/rpc/tree/__fixtures__')

describe('AI Vault Pi v3 fixture scan', () => {
  it('lists the v3 session with active-branch metrics and raw tree totals', async () => {
    const result = await scanAiVaultSessions({
      ...isolatedScanRoots(join(FIXTURE_DIR, 'scan-root-that-does-not-exist')),
      piSessionsDir: FIXTURE_DIR,
      limit: 10
    })
    const listed = parseAiVaultListResult(result)
    const session = listed.sessions.find(
      (row) => row.sessionId === '019f0000-1111-7222-8333-444444444444'
    ) as PiAiVaultSession | undefined
    expect(session).toBeDefined()
    expect(session).toMatchObject({
      title: 'Refactor auth module',
      titleKind: 'named',
      model: 'gpt-5.4',
      messageCount: 4,
      totalTokens: 52510
    })
    expect(session?.previewMessages.map((message) => message.text)).toEqual([
      'first prompt',
      'first answer',
      'Extension note',
      'follow up after compaction',
      'final answer'
    ])
    expect(session?.piTree).toMatchObject({
      version: 3,
      leafId: 'n1',
      branchCount: 2,
      activeMessageCount: 4,
      rawMessageCount: 6,
      activeTokens: 51010,
      rawTokens: 52510,
      compactionCount: 1,
      branchSummaryCount: 1,
      activeCompactionBoundaryId: 'a3'
    })
  }, 20_000)
})
