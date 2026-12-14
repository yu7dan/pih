import { physicalSessionCandidates } from '../../ai-vault/session-scanner-types'
import type { AiVaultScanIssue } from '../../../shared/ai-vault/contracts/ai-vault-types'
import { withSessionParseCacheTrace } from '../../ai-vault/parse-cache/session-parse-cache-trace'
import {
  mergeDegradedRoots,
  scanIssueDegradedRoots,
  unreadableRoots,
  type SessionSearchDegradedRoot
} from '../discovery/session-search-degraded-roots'
import { retireDeletedSessionSearchSources } from '../discovery/session-search-deleted-sources'
import type { SessionSearchDirectoryReader } from '../discovery/session-search-directory-listings'
import { runSessionSearchIndexPass } from './session-search-index-pass'
import {
  discoverSessionSearchCandidates,
  isUnderScanRoot,
  sessionSearchEmptiedRoots,
  sessionSearchRootListings,
  type SessionSearchScanRoots
} from '../discovery/session-search-scan-roots'
import type {
  SessionSearchFileRow,
  SessionSearchIndexStore
} from '../storage/session-search-store-types'
import { sessionSearchEnumeratedContainers } from '../discovery/session-search-synthetic-sources'
import type { SessionDiscoveryStatCache } from '../../ai-vault/discovery/session-discovery-stat-cache'

const RETIREMENT_ROWS_PER_CYCLE = 512
const RETIREMENT_DIRECTORIES_PER_PASS = 512

export type SessionSearchPassArgs = {
  store: SessionSearchIndexStore
  roots: SessionSearchScanRoots
  full: boolean
  recentPerAgent: number
  previousRootsWithFiles?: ReadonlySet<string>
  readDeadline?: () => () => boolean
  skipPurge?: boolean
  statCache?: SessionDiscoveryStatCache
  listings: SessionSearchDirectoryReader
  signal?: AbortSignal
}

export type SessionSearchPassResult = {
  rootsWithFiles: Set<string>
  degradedRoots: SessionSearchDegradedRoot[]
  completed: boolean
  outOfTime: boolean
  left: number
}

export async function runSessionSearchPass(
  args: SessionSearchPassArgs
): Promise<SessionSearchPassResult> {
  const { store, signal } = args
  await store.prepare?.()
  if (args.full && !args.skipPurge) {
    await store.purgeOlderThan(store.retentionCutoff, signal)
  }
  const swept = await discoverSessionSearchCandidates(args.roots, {
    limitPerAgent: args.full ? Number.POSITIVE_INFINITY : args.recentPerAgent,
    statCache: args.statCache,
    signal
  })
  const issues: AiVaultScanIssue[] = [...swept.issues]

  let completed = true
  let outOfTime = false
  let left = 0
  const candidates = swept.candidates
  const rows = new Map(store.files().map((row) => [row.path, row]))
  const overdue = args.readDeadline?.()
  try {
    const read = await withSessionParseCacheTrace('index', () =>
      runSessionSearchIndexPass(store, candidates, {
        signal,
        rows,
        overdue
      })
    )
    outOfTime = read.outOfTime
    left = read.left
    for (const path of read.retired) {
      rows.delete(path)
    }
  } catch (error) {
    if (!signal?.aborted) {
      throw error
    }
    completed = false
  }

  const listings = sessionSearchRootListings(args.roots, swept.discoveries)
  const roots = listings.map((listing) => listing.root)
  const rootsWithFiles = new Set(
    listings.filter((listing) => listing.files > 0).map((listing) => listing.root)
  )
  const previousRootsWithFiles = args.previousRootsWithFiles
  const physical = swept.candidates.flatMap(physicalSessionCandidates)
  const discovered = new Set(physical.map((candidate) => candidate.file.path))
  const retirement = completed
    ? await retireDeletedSessionSearchSources({
        store,
        paths: retirementCandidates(rows, discovered, roots, args.full),
        roots,
        discovered,
        enumeratedContainers: args.full
          ? sessionSearchEnumeratedContainers(physical, issues, swept.discoveries)
          : undefined,
        emptiedRoots: previousRootsWithFiles
          ? sessionSearchEmptiedRoots(previousRootsWithFiles, rootsWithFiles)
          : new Set(),
        listings: args.listings,
        retiredFileRoots: swept.discoveries.flatMap((discovery) => discovery.aliasRootDirs ?? []),
        directoryLimit: RETIREMENT_DIRECTORIES_PER_PASS,
        signal
      })
    : { retired: [], unverifiable: [], unchecked: [], degradedRoots: [] }

  const unlistable = completed
    ? await unreadableRoots(
        roots.filter((root) => !rootsWithFiles.has(root)),
        args.listings,
        signal
      )
    : []

  await store.flush?.()
  return {
    rootsWithFiles,
    degradedRoots: mergeDegradedRoots(
      scanIssueDegradedRoots(roots, issues, swept.discoveries),
      retirement.degradedRoots,
      unlistable
    ),
    completed,
    outOfTime,
    left
  }
}

function retirementCandidates(
  rows: ReadonlyMap<string, SessionSearchFileRow>,
  discovered: ReadonlySet<string>,
  roots: readonly string[],
  full: boolean
): string[] {
  const undiscovered = [...rows.values()].filter((row) => !discovered.has(row.path))
  if (full) {
    return undiscovered.map((row) => row.path)
  }
  return undiscovered
    .filter((row) => roots.some((root) => isUnderScanRoot(row.path, root)))
    .sort((left, right) => right.mtimeMs - left.mtimeMs)
    .slice(0, RETIREMENT_ROWS_PER_CYCLE)
    .map((row) => row.path)
}
