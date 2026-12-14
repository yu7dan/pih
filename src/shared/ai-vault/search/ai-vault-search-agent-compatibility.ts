import type { AiVaultAgent } from '../contracts/ai-vault-types'
import type { AiVaultSearchStatus } from './ai-vault-search-types'

const LEGACY_SEARCH_AGENTS: readonly AiVaultAgent[] = ['pi']

export function compatibleSearchAgents(
  agents: readonly AiVaultAgent[],
  status: Pick<
    AiVaultSearchStatus,
    'supportedAgents' | 'supportsQoderHistory' | 'supportsJcodeHistory'
  >
): AiVaultAgent[] {
  const supported = new Set(status.supportedAgents ?? LEGACY_SEARCH_AGENTS)
  return agents.filter((agent) => supported.has(agent))
}
