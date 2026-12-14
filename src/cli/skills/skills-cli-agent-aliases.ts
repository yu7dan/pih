import {
  isSkillInstallProviderId,
  type SkillInstallProviderId
} from '../../shared/skills/installation/skill-install-providers'

export function skillsCliAgentAliases(
  agentKeys: Readonly<Record<string, string | null>>
): ReadonlyMap<string, SkillInstallProviderId> {
  const providersByKey = new Map<string, SkillInstallProviderId[]>()
  for (const [agent, key] of Object.entries(agentKeys)) {
    if (!key || !isSkillInstallProviderId(agent)) {
      continue
    }
    const providers = providersByKey.get(key) ?? []
    providers.push(agent)
    providersByKey.set(key, providers)
  }

  const aliases = new Map<string, SkillInstallProviderId>()
  for (const [key, providers] of providersByKey) {
    if (providers.length !== 1) {
      throw new Error(`Skills CLI agent key "${key}" needs an explicit canonical provider.`)
    }
    aliases.set(key, providers[0])
  }
  return aliases
}
