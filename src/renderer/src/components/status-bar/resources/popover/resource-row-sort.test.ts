import { expect, it } from 'vitest'
import type {
  UnifiedProjectGroup,
  UnifiedSessionRow,
  UnifiedWorktreeRow
} from '../workspace-attribution/resource-usage-merge-types'
import { sortProjectGroups, sortWorktrees } from './resource-row-sort'
import type { Translate } from '@/i18n/use-translate'

const MB = 1024 * 1024

function session(
  id: string,
  label: string,
  cpu: number | null,
  memory: number | null
): UnifiedSessionRow {
  return {
    sessionId: id,
    paneKey: null,
    pid: 1,
    label,
    bound: true,
    agentOwnership: 'absent',
    tabId: null,
    cpu,
    memory,
    hasLocalSamples: true
  }
}

function worktree(id: string, memory: number, cpu: number): UnifiedWorktreeRow {
  return {
    hasLocalSamples: true,
    isRemote: false,
    worktreeId: id,
    worktreeName: id,
    repoId: 'repo',
    repoName: 'repo',
    cpu,
    memory,
    history: [],
    browsers: [],
    chats: [
      { agentSessionId: `${id}-a`, agent: 'pi', name: 'beta', cpu: 0, memory: 90 * MB },
      { agentSessionId: `${id}-b`, agent: 'pi', name: 'alpha', cpu: 40, memory: 386 * MB },
      { agentSessionId: `${id}-c`, agent: 'pi', name: null, cpu: 3, memory: 164 * MB }
    ],
    sessions: [
      session(`${id}-s1`, 'zsh', 0, 10 * MB),
      session(`${id}-s2`, 'dev', null, null),
      session(`${id}-s3`, 'build', 9, 50 * MB)
    ]
  }
}

it('orders chats and terminals inside each workspace by the sorted column', () => {
  const [byMemory] = sortWorktrees([worktree('w', 1, 1)], 'memory')
  expect(byMemory.chats?.map((c) => c.name ?? c.agent)).toEqual(['alpha', 'pi', 'beta'])
  // Unsampled terminals stay last in descending metric sorts.
  expect(byMemory.sessions.map((s) => s.label)).toEqual(['build', 'zsh', 'dev'])

  const [byCpu] = sortWorktrees([worktree('w', 1, 1)], 'cpu')
  expect(byCpu.chats?.map((c) => c.name ?? c.agent)).toEqual(['alpha', 'pi', 'beta'])

  const [byName] = sortWorktrees([worktree('w', 1, 1)], 'name')
  expect(byName.chats?.map((c) => c.name ?? c.agent)).toEqual(['alpha', 'beta', 'pi'])
  expect(byName.sessions.map((s) => s.label)).toEqual(['build', 'dev', 'zsh'])
})

it('orders workspaces by the sorted column', () => {
  const small = worktree('small', 1 * MB, 0)
  const large = worktree('large', 9 * MB, 0)
  expect(sortWorktrees([small, large], 'memory').map((w) => w.worktreeId)).toEqual([
    'large',
    'small'
  ])
})

it('sorts project groups by the label their row shows', () => {
  const group = (repoId: string, repoName: string): UnifiedProjectGroup => ({
    repoId,
    repoName,
    cpu: 0,
    memory: 0,
    hasRemoteChildren: false,
    worktrees: []
  })
  const t: Translate = (key) => (key === 'resourceManager.homeFolder' ? 'Home folder' : key)
  const sorted = sortProjectGroups(
    [group('z', 'zeta'), group('h', '~'), group('a', 'atlas')],
    'name',
    t
  )
  expect(sorted.map((g) => g.repoId)).toEqual(['a', 'h', 'z'])
})
