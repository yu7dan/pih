import { AI_VAULT_AGENTS, type AiVaultAgent } from '../contracts/ai-vault-types'
import type { AiVaultSearchStatus } from './ai-vault-search-types'

const LEGACY_SEARCH_AGENTS: readonly AiVaultAgent[] = ['pi']

type KnownAiVaultAgent = (typeof AI_VAULT_AGENTS)[number]

export function compatibleSearchAgents(
  agents: readonly AiVaultAgent[],
  status: Pick<
    AiVaultSearchStatus,
    'supportedAgents' | 'supportsQoderHistory' | 'supportsJcodeHistory'
  >
): KnownAiVaultAgent[] {
  const supported = new Set(status.supportedAgents ?? LEGACY_SEARCH_AGENTS)
  return agents.filter(
    (agent): agent is KnownAiVaultAgent =>
      supported.has(agent) && AI_VAULT_AGENTS.some((known) => known === agent)
  )
}
