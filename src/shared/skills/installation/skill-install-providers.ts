import type { TuiAgent } from '../../agent-launch/catalog/tui-agent'

/** Null segments use canonical .agents/skills without a separate placement; IDs match detected Pih agents. */
export type SkillInstallProviderEntry = {
  id: TuiAgent
  displayName: string
  globalSegments: readonly string[] | null
  workspaceSegments: readonly string[] | null
  /** Env var relocating the agent's home (skills in `<home>/skills`). */
  homeEnv?: string
}

export const SKILL_INSTALL_PROVIDERS: readonly SkillInstallProviderEntry[] = Object.freeze([
  {
    id: 'pi',
    displayName: 'Pi',
    globalSegments: null,
    workspaceSegments: null
  }
])

export type SkillInstallProviderDefinition = SkillInstallProviderEntry
export type SkillInstallProviderId = TuiAgent

export function isSkillInstallProviderId(value: string): value is SkillInstallProviderId {
  return SKILL_INSTALL_PROVIDERS.some((provider) => provider.id === value)
}

/** Explicit choices include agents installed later; removal omits choices to clean every previously used root. */
export function selectedOrDetectedSkillProviders(
  detectedProviders: readonly string[],
  selectedProviders: readonly string[] | undefined
): readonly string[] {
  return selectedProviders ?? detectedProviders
}
