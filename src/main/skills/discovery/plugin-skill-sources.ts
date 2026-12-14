import type { SkillScanRoot } from './skill-discovery-sources'

export async function discoverPluginSkillSources(_args: {
  homeDir: string
  cwd: string
  signal?: AbortSignal
}): Promise<SkillScanRoot[]> {
  return []
}
