import { join } from 'node:path'
import {
  isSkillInstallProviderId,
  type SkillInstallProviderId
} from '../../../shared/skills/installation/skill-install-providers'
import { detectInstalledAgentsWithShellPathHydration } from '../../preflight/installed-agent-detection'
import { resolveEnvironmentSkillProviderRoots } from '../providers/skill-provider-runtime-roots'
import type { BundledSkillServiceInput } from './bundled-skill-installation'
import type { BundledSkillTargetRequest } from './bundled-skill-targets'

export type BundledSkillSelection = {
  names?: readonly string[]
  force?: readonly string[] | 'all'
  installedOnly?: boolean
}

export async function localBundledSkillInput(options: {
  userDataPath: string
  destination: BundledSkillTargetRequest['destination']
  agents?: readonly SkillInstallProviderId[]
  includeAgent?: SkillInstallProviderId
  claudeConfigDirectory?: string | null
  selection: BundledSkillSelection
}): Promise<BundledSkillServiceInput> {
  const { destination, selection } = options
  const agents = options.agents ?? [
    ...new Set([
      ...(await detectInstalledAgentsWithShellPathHydration()).filter(isSkillInstallProviderId),
      ...(options.includeAgent ? [options.includeAgent] : [])
    ])
  ]
  return {
    destination,
    agents,
    providerRootOverrides:
      destination.scope === 'global'
        ? resolveEnvironmentSkillProviderRoots(process.env, destination.homeDirectory)
        : {},
    stateDirectory: join(options.userDataPath, 'skill-installs'),
    ...(selection.names ? { names: selection.names } : {}),
    ...(selection.force ? { force: selection.force } : {}),
    ...(selection.installedOnly ? { installedOnly: true } : {})
  }
}
