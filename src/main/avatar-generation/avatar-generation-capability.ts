import type {
  AvatarGenerationCapability,
  AvatarImageAgent
} from '../../shared/avatar-generation/avatar-generation-contract'

/** `null` env: the agent's selected account couldn't be prepared, so it must not run. */
export type AvatarAgentEnv = (
  agent: AvatarImageAgent
) => Promise<NodeJS.ProcessEnv | undefined | null>

/** No stripped non-Pi image agent remains; an empty capability hides Generate. */
export async function probeAvatarGenerationCapability(
  _envFor: AvatarAgentEnv
): Promise<AvatarGenerationCapability> {
  return { agents: [] }
}
