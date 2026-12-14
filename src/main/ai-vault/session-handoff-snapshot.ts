import type {
  AiVaultSessionHandoffArgs,
  AiVaultSessionHandoffResult
} from '../../shared/ai-vault/contracts/ai-vault-session-handoff'

export async function writeAiVaultSessionHandoffSnapshot(
  _args: Pick<AiVaultSessionHandoffArgs, 'agent' | 'filePath' | 'sessionId'>
): Promise<AiVaultSessionHandoffResult> {
  return {}
}
