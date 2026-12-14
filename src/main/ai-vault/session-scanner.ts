import type {
  AiVaultListResult,
  AiVaultScanIssue,
  AiVaultSession
} from '../../shared/ai-vault/contracts/ai-vault-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import { withSpan } from '../observability/tracer'
import { sessionSortTime } from './parsing/session-scanner-accumulator'
import { dedupeScannedSessions } from './parsing/session-root-dedup'
import { sessionCandidatesFromDiscoveries } from './discovery/session-scanner-candidates'
import { parseSessionCandidates } from './parsing/session-scanner-candidate-parse'
import { createSessionParseStats } from './parse-cache/session-scanner-parse-cache'
import { withSessionParseCacheTrace } from './parse-cache/session-parse-cache-trace'
import {
  aiVaultScanWorkload,
  noteAiVaultScanReading
} from './scan-lifecycle/ai-vault-scan-progress'
import { yieldScanInventory } from './scope/session-scanner-scope-inventory'
import { prepareScopeScan, scanInScopeSessions } from './scope/session-scanner-scope-walk'
import { discoverAiVaultSessionSources } from './discovery/session-scanner-source-discovery'
import type { AiVaultScanOptions } from './session-scanner-types'
import { scopeOnlyScan } from './scope/session-scope-cwd'
import { throwIfAiVaultScanCancelled } from './scan-lifecycle/ai-vault-scan-cancellation'
import { DEFAULT_AI_VAULT_SCAN_LIMIT } from '../../shared/ai-vault/scanning/ai-vault-session-depth'

const SESSION_PARSE_CANDIDATE_MULTIPLIER = 2

export async function scanAiVaultSessions(
  options: AiVaultScanOptions = {}
): Promise<AiVaultListResult> {
  return withSpan('aiVault.scan', (span) =>
    withSessionParseCacheTrace('scan', async () => {
      const limit = options.unlimited
        ? Number.POSITIVE_INFINITY
        : clampPositiveInteger(options.limit, DEFAULT_AI_VAULT_SCAN_LIMIT)
      const limitPerAgent = options.unlimited
        ? Number.POSITIVE_INFINITY
        : clampPositiveInteger(options.limitPerAgent, limit * SESSION_PARSE_CANDIDATE_MULTIPLIER)
      const platform = options.platform ?? process.platform
      const executionHostId = options.executionHostId ?? LOCAL_EXECUTION_HOST_ID
      const issues: AiVaultScanIssue[] = []
      const parseStats = createSessionParseStats()
      throwIfAiVaultScanCancelled(options.signal)
      const discoveries = await discoverAiVaultSessionSources({
        options,
        limitPerAgent,
        issues
      })
      throwIfAiVaultScanCancelled(options.signal)
      const scopeOnly = scopeOnlyScan(options)
      const emitSession = options.onSessionFound
      const candidates = scopeOnly
        ? []
        : await sessionCandidatesFromDiscoveries(discoveries, options)
      const parseCandidates = scopeOnly
        ? []
        : candidates.slice(0, limit * SESSION_PARSE_CANDIDATE_MULTIPLIER)

      const workload = aiVaultScanWorkload(options.signal)
      if (workload && parseCandidates.length > 0) {
        for (const [index, candidate] of parseCandidates.entries()) {
          await yieldScanInventory(index, options.signal)
          workload.register(candidate, 'global')
        }
      }
      const preparedScope = await prepareScopeScan({ discoveries, options, limit })
      const walkCandidateCount = preparedScope.walkCandidates.length
      throwIfAiVaultScanCancelled(options.signal)
      noteAiVaultScanReading(options.signal)

      let cappedSessions: AiVaultSession[] = []
      let alreadyParsedFilePaths: ReadonlySet<string> = new Set<string>()
      if (!scopeOnly) {
        const parsedSessions = await parseSessionCandidates({
          candidates: parseCandidates,
          limit,
          platform,
          executionHostId,
          issues,
          parseStats,
          signal: options.signal,
          settled: (candidate, parsed) => workload?.settle(candidate, 'global', parsed),
          onSessionFound: emitSession
        })
        const recentSessions = dedupeScannedSessions(parsedSessions).sort(
          (left, right) => sessionSortTime(right) - sessionSortTime(left)
        )
        cappedSessions = recentSessions.slice(0, limit)
        alreadyParsedFilePaths = new Set(cappedSessions.map((session) => session.filePath))
      }

      const scopeSessions = await scanInScopeSessions({
        prepared: preparedScope,
        discoveries,
        options,
        limit,
        alreadyParsedFilePaths,
        platform,
        executionHostId,
        issues,
        parseStats,
        onSessionFound: emitSession
      })
      throwIfAiVaultScanCancelled(options.signal)

      span.setAttribute('candidates', scopeOnly ? walkCandidateCount : candidates.length)
      span.setAttribute('reused', parseStats.reused)
      span.setAttribute('incremental', parseStats.incremental)
      span.setAttribute('fullParses', parseStats.fullParses)
      span.setAttribute('earlyStopped', parseStats.earlyStopped)
      span.setAttribute('bytesRead', parseStats.bytesRead)
      span.setAttribute('issues', issues.length)

      return {
        sessions: mergeSessions(cappedSessions, scopeSessions),
        issues: issues.map((issue) => ({ executionHostId, ...issue })),
        scannedAt: new Date().toISOString()
      }
    })
  )
}

function mergeSessions(
  cappedSessions: AiVaultSession[],
  scopeSessions: AiVaultSession[]
): AiVaultSession[] {
  if (scopeSessions.length === 0) {
    return cappedSessions
  }
  const byId = new Map<string, AiVaultSession>()
  for (const session of cappedSessions) {
    byId.set(session.id, session)
  }
  for (const session of scopeSessions) {
    byId.set(session.id, session)
  }
  return dedupeScannedSessions([...byId.values()]).sort(
    (left, right) => sessionSortTime(right) - sessionSortTime(left)
  )
}

function clampPositiveInteger(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback
}
