import type { ExecutionHostId } from '../../execution-host/execution-host'
import type { AiVaultAgent } from './ai-vault-types'

export function isAiVaultDatabaseAgent(_agent: AiVaultAgent): _agent is never {
  return false
}

export function isAiVaultDatabaseSession(_session: {
  agent: AiVaultAgent
  filePath?: string
}): boolean {
  return false
}

export const AI_VAULT_SESSION_HANDOFF_TIMEOUT_MS = 30_000

export type AiVaultSessionHandoffArgs = {
  agent: AiVaultAgent
  filePath: string
  sessionId?: string
  executionHostId?: ExecutionHostId
}

export type AiVaultSessionHandoffResult = { transcriptPath?: string }

export function readAiVaultSessionHandoffResult(value: unknown): AiVaultSessionHandoffResult {
  const transcriptPath =
    value && typeof value === 'object' && 'transcriptPath' in value ? value.transcriptPath : null
  return typeof transcriptPath === 'string' && transcriptPath ? { transcriptPath } : {}
}

export type AiVaultSessionHandoffPrompts = { focused?: string; full?: string }
