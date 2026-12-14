import type { Repo } from '../../../repository/repo-types'
import type { GlobalSettings } from '../../../settings/global-settings-types'
import type { SourceControlAiOperation } from '../settings/source-control-ai-settings-types'

export type AntigravityGenerationRequestInput = {
  sourceControlAiResolvedParams?: { agentId: string }
  sourceControlAi?: GlobalSettings['sourceControlAi']
  commitMessageAi?: GlobalSettings['commitMessageAi']
  agentCmdOverrides?: GlobalSettings['agentCmdOverrides']
  defaultTuiAgent?: GlobalSettings['defaultTuiAgent']
  commitMessageDiscoveryHostKey?: string
}

export function requiresAntigravityHeadlessGeneration(
  _operation: SourceControlAiOperation,
  _params: AntigravityGenerationRequestInput | null | undefined,
  _repo?: Pick<Repo, 'sourceControlAi'> | null
): boolean {
  return false
}
