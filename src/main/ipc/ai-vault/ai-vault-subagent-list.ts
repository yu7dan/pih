import type {
  AiVaultSubagentListArgs,
  AiVaultSubagentListResult
} from '../../../shared/ai-vault/contracts/ai-vault-types'

export async function listAiVaultSubagentSessions(
  _args?: AiVaultSubagentListArgs
): Promise<AiVaultSubagentListResult> {
  return { sessions: [], issues: [] }
}
