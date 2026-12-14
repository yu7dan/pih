import type { AiVaultSubagentListResult } from '../../../shared/ai-vault/contracts/ai-vault-types'
import type { AiVaultServiceSubagentRequest } from './session-scanner-service-protocol'

export async function listLocalAiVaultSubagentSessions(
  _request: AiVaultServiceSubagentRequest
): Promise<AiVaultSubagentListResult> {
  return { sessions: [], issues: [] }
}
