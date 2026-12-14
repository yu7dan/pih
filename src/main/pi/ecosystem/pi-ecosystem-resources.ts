import { stat } from 'node:fs/promises'
import type {
  PiEcosystemResource,
  PiEcosystemResourceGroup,
  PiEcosystemResourceKind,
  PiEcosystemScope
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { resolvePiResourceDirectory, type PiEcosystemRoots } from './pi-ecosystem-paths'
import { scanSkills } from './pi-ecosystem-skill-scanner'
import { scanExtensions, scanPrompts, scanThemes } from './pi-ecosystem-file-scanners'

const SCANNERS: Record<
  PiEcosystemResourceKind,
  (directory: string, scope: PiEcosystemScope) => Promise<PiEcosystemResource[]>
> = {
  skill: scanSkills,
  extension: scanExtensions,
  prompt: scanPrompts,
  theme: scanThemes
}

async function scanGroup(
  roots: PiEcosystemRoots,
  scope: PiEcosystemScope,
  kind: PiEcosystemResourceKind
): Promise<PiEcosystemResourceGroup> {
  const directory = resolvePiResourceDirectory(roots, scope, kind)
  if (!directory) {
    return { kind, scope, directory: '', exists: false, resources: [] }
  }
  let exists = false
  try {
    exists = (await stat(directory)).isDirectory()
  } catch {
    return { kind, scope, directory, exists: false, resources: [] }
  }
  if (!exists) {
    return { kind, scope, directory, exists: false, resources: [] }
  }
  try {
    const resources = await SCANNERS[kind](directory, scope)
    return { kind, scope, directory, exists: true, resources }
  } catch (error) {
    return {
      kind,
      scope,
      directory,
      exists: true,
      resources: [],
      error: error instanceof Error ? error.message : 'Could not scan directory'
    }
  }
}

export async function scanPiEcosystemResources(
  roots: PiEcosystemRoots,
  kind: PiEcosystemResourceKind
): Promise<PiEcosystemResourceGroup[]> {
  const groups: PiEcosystemResourceGroup[] = [await scanGroup(roots, 'user', kind)]
  if (roots.projectPiDir) {
    groups.push(await scanGroup(roots, 'project', kind))
  }
  return groups
}
