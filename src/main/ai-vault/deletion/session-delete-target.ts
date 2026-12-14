import { resolve } from 'node:path'
import type { AiVaultAgent } from '../../../shared/ai-vault/contracts/ai-vault-types'
import {
  isAiVaultFileDeletableAgent,
  isAiVaultSyntheticSessionPath,
  type AiVaultSessionDeleteRejectionCode,
  type AiVaultSessionDeleteValidationResult
} from '../../../shared/ai-vault/contracts/ai-vault-session-deletion'
import {
  LOCAL_EXECUTION_HOST_ID,
  normalizeExecutionHostId,
  type ExecutionHostId
} from '../../../shared/execution-host/execution-host'
import { isPathInsideOrEqual } from '../../../shared/file-access/cross-platform-path'
import {
  sessionDeleteAgentSource,
  sessionRowRootDirs
} from '../discovery/session-scanner-agent-sources'
import { isDiscoverableSessionFile } from '../discovery/session-file-discovery'
import type { AiVaultScanOptions } from '../session-scanner-types'

export type ValidateAiVaultSessionDeleteTargetArgs = {
  agent: AiVaultAgent
  sessionId?: string
  filePath: string
  executionHostId: ExecutionHostId | null | undefined
  wslHomeDirs?: readonly string[]
  rootOptions?: AiVaultScanOptions
}

export function validateAiVaultSessionDeleteTarget(
  args: ValidateAiVaultSessionDeleteTargetArgs
): AiVaultSessionDeleteValidationResult {
  const { agent } = args
  const filePath = typeof args.filePath === 'string' ? args.filePath.trim() : ''
  if (!filePath) {
    return rejected(agent, 'invalid-path')
  }
  if (!isAiVaultFileDeletableAgent(agent)) {
    return rejected(agent, 'unsupported-agent')
  }
  if (normalizeExecutionHostId(args.executionHostId) !== LOCAL_EXECUTION_HOST_ID) {
    return rejected(agent, 'non-local-host')
  }
  if (isAiVaultSyntheticSessionPath(filePath)) {
    return rejected(agent, 'synthetic-path')
  }
  const resolvedPath = resolve(filePath)
  const source = sessionDeleteAgentSource(agent)
  const roots = sessionRowRootDirs(agent, args.rootOptions ?? {}, args.wslHomeDirs ?? [])
    .filter((rootDir) => rootDir.trim().length > 0)
    .map((rootDir) => resolve(rootDir))
  const matchedRoot = roots.find((root) => isPathInsideOrEqual(root, resolvedPath))
  if (!matchedRoot) {
    return rejected(agent, 'path-outside-known-roots')
  }
  if (!isDiscoverableSessionFile(source, matchedRoot, resolvedPath)) {
    return rejected(agent, 'undiscoverable-path')
  }
  return {
    allowed: true,
    agent,
    resolvedPath,
    removals: [{ path: resolvedPath, kind: 'file', roots }]
  }
}

function rejected(
  agent: AiVaultAgent,
  reason: AiVaultSessionDeleteRejectionCode
): AiVaultSessionDeleteValidationResult {
  return { allowed: false, agent, reason }
}
