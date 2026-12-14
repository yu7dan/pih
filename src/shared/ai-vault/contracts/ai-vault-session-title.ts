import type { AiVaultAgent, AiVaultSessionTitleKind } from './ai-vault-types'
import type { ExecutionHostId } from '../../execution-host/execution-host'

export const AI_VAULT_SESSION_TITLE_REQUEST_MAX_COUNT = 64

export const AI_VAULT_TITLE_AGENTS = ['pi'] as const satisfies readonly AiVaultAgent[]

export type AiVaultTitleAgent = (typeof AI_VAULT_TITLE_AGENTS)[number] | (string & {})

export type AiVaultSessionTitle = {
  agent: AiVaultTitleAgent
  sessionId: string
  title: string
  kind?: AiVaultSessionTitleKind
}

export function aiVaultTitleOfSession(
  title: AiVaultSessionTitle | null | undefined,
  agent: string | null | undefined,
  sessionId: string | undefined
): AiVaultSessionTitle | null {
  return title && title.agent === agent && title.sessionId === sessionId ? title : null
}

export type AiVaultSessionTitleRequest = {
  agent: AiVaultSessionTitle['agent']
  sessionId: string
  transcriptPath?: string
}

export type AiVaultSessionTitlesArgs = {
  executionHostScope?: ExecutionHostId
  requests: AiVaultSessionTitleRequest[]
}

export type AiVaultSessionTitlesResult = {
  titles: AiVaultSessionTitle[]
}

export function isAiVaultTitleAgent(
  agent: string | null | undefined
): agent is AiVaultSessionTitle['agent'] {
  return agent === 'pi'
}

export function sameAiVaultSessionTitle(
  a: AiVaultSessionTitle | null | undefined,
  b: AiVaultSessionTitle | null | undefined
): boolean {
  return (
    a?.agent === b?.agent &&
    a?.sessionId === b?.sessionId &&
    a?.title === b?.title &&
    a?.kind === b?.kind
  )
}
