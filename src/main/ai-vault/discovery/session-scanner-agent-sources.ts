import { homedir } from 'node:os'
import { join } from 'node:path'
import type { AiVaultAgent } from '../../../shared/ai-vault/contracts/ai-vault-types'
import type { AiVaultFileDeletableAgent } from '../../../shared/ai-vault/contracts/ai-vault-session-deletion'
import { sessionRootDirs } from './session-scanner-roots'
import type { AiVaultScanOptions, FileWithMtime } from '../session-scanner-types'
import { normalizeAgentSessionsDir } from './agent-session-directories'

export function piSessionHistorySessionsDir(): string {
  return normalizeAgentSessionsDir(
    process.env.PI_CODING_AGENT_DIR?.trim() || join(homedir(), '.pi', 'agent', 'sessions'),
    '.pi'
  )
}

/** Shared discovery rules constrain which paths the delete validator accepts. */
export type AiVaultAgentSource = {
  rootDirs: (options: AiVaultScanOptions, wslHomeDirs: readonly string[]) => string[]
  extensions: readonly string[]
  filePredicate?: (filePath: string) => boolean
  selectFiles?: (files: readonly FileWithMtime[]) => FileWithMtime[]
  contentDependencyPath?: (filePath: string) => string | undefined | Promise<string | undefined>
  directoryPredicate?: (name: string, depth: number) => boolean
  mergeRootDiscoveries?: boolean
  dedupeRealRootDirs?: boolean
}

type AiVaultAgentSourceTable = Record<AiVaultFileDeletableAgent, AiVaultAgentSource> &
  Partial<Record<AiVaultAgent, AiVaultAgentSource>>

export const AI_VAULT_AGENT_SOURCES: AiVaultAgentSourceTable = {
  pi: {
    rootDirs: (options, wslHomeDirs) =>
      sessionRootDirs(options.piSessionsDir ?? piSessionHistorySessionsDir(), wslHomeDirs, [
        '.pi',
        'agent',
        'sessions'
      ]),
    extensions: ['.jsonl']
  }
}

export function sessionDeleteAgentSource(agent: AiVaultFileDeletableAgent): AiVaultAgentSource {
  return AI_VAULT_AGENT_SOURCES[agent]
}

export function sessionRowRootDirs(
  agent: AiVaultFileDeletableAgent,
  options: AiVaultScanOptions,
  wslHomeDirs: readonly string[]
): string[] {
  return sessionDeleteAgentSource(agent).rootDirs(options, wslHomeDirs)
}
