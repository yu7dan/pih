import type { AiVaultAgent } from './ai-vault-types'
import type { ExecutionHostId } from '../../execution-host/execution-host'

export type AiVaultDeleteSessionArgs = {
  agent: AiVaultAgent
  sessionId?: string
  filePath: string
  executionHostId?: ExecutionHostId
  expectedEnvironmentPairingRevision?: number
}

export type AiVaultDeleteSessionResult =
  | { outcome: 'deleted' }
  | { outcome: 'rejected'; agent: AiVaultAgent; reason: AiVaultSessionDeleteRejectionCode }
  | { outcome: 'failed'; agent: AiVaultAgent; error: string }

export const AI_VAULT_FILE_DELETABLE_AGENTS = ['pi'] as const satisfies readonly AiVaultAgent[]

export type AiVaultFileDeletableAgent = (typeof AI_VAULT_FILE_DELETABLE_AGENTS)[number]

export const AI_VAULT_DELETABLE_AGENTS = [
  ...AI_VAULT_FILE_DELETABLE_AGENTS
] as const satisfies readonly AiVaultAgent[]

export type AiVaultDeletableAgent = (typeof AI_VAULT_DELETABLE_AGENTS)[number]

export function isAiVaultDeletableAgent(agent: AiVaultAgent): agent is AiVaultDeletableAgent {
  return AI_VAULT_DELETABLE_AGENTS.some((deletable) => deletable === agent)
}

export function isAiVaultFileDeletableAgent(
  agent: AiVaultAgent
): agent is AiVaultFileDeletableAgent {
  return AI_VAULT_FILE_DELETABLE_AGENTS.some((deletable) => deletable === agent)
}

export type AiVaultDatabaseRowAgent = never

export function isAiVaultDatabaseRowAgent(_agent: AiVaultAgent): _agent is AiVaultDatabaseRowAgent {
  return false
}

export function isAiVaultSyntheticSessionPath(filePath: string): boolean {
  return filePath.includes('#')
}

export const AI_VAULT_SESSION_DELETE_REJECTION_CODES = [
  'invalid-path',
  'unsupported-agent',
  'non-local-host',
  'host-update-required',
  'synthetic-path',
  'path-outside-known-roots',
  'session-in-use',
  'undiscoverable-path',
  'no-session-directory',
  'unexpected-target-kind'
] as const

export type AiVaultSessionDeleteRejectionCode =
  (typeof AI_VAULT_SESSION_DELETE_REJECTION_CODES)[number]

export type AiVaultSessionDeleteRemoval = {
  path: string
  kind: 'file' | 'directory'
  roots: readonly string[]
}

export type AiVaultSessionDeleteWitness =
  | { path: string; kind: 'file'; roots: readonly string[] }
  | { path: string; kind: 'chunk-directory'; roots: readonly string[] }

export type AiVaultSessionDeleteAllowedResult = {
  allowed: true
  agent: AiVaultFileDeletableAgent
  resolvedPath: string
  removals: readonly AiVaultSessionDeleteRemoval[]
  witnesses?: readonly AiVaultSessionDeleteWitness[]
}

export type AiVaultSessionDeleteRejectedResult = {
  allowed: false
  agent: AiVaultAgent
  reason: AiVaultSessionDeleteRejectionCode
}

export type AiVaultSessionDeleteValidationResult =
  | AiVaultSessionDeleteAllowedResult
  | AiVaultSessionDeleteRejectedResult
