import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import type {
  PiEcosystemResourceKind,
  PiEcosystemScope
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'

export type PiEcosystemRoots = {
  agentDir: string
  agentDirSource: 'PI_CODING_AGENT_DIR' | 'default'
  projectRoot: string | null
  projectPiDir: string | null
}

const RESOURCE_DIRECTORY_NAMES: Record<PiEcosystemResourceKind, string> = {
  skill: 'skills',
  extension: 'extensions',
  prompt: 'prompts',
  theme: 'themes'
}

export function resolvePiAgentDir(
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir()
): { dir: string; source: 'PI_CODING_AGENT_DIR' | 'default' } {
  const explicit = env.PI_CODING_AGENT_DIR?.trim()
  if (explicit) {
    return { dir: resolve(explicit), source: 'PI_CODING_AGENT_DIR' }
  }
  return { dir: join(home, '.pi', 'agent'), source: 'default' }
}

export function resolvePiEcosystemRoots(
  workspacePath: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir()
): PiEcosystemRoots {
  const { dir, source } = resolvePiAgentDir(env, home)
  const trimmed = workspacePath?.trim() ?? ''
  const projectRoot = trimmed && isAbsolute(trimmed) ? resolve(trimmed) : null
  return {
    agentDir: dir,
    agentDirSource: source,
    projectRoot,
    projectPiDir: projectRoot ? join(projectRoot, '.pi') : null
  }
}

export function resolvePiResourceDirectory(
  roots: PiEcosystemRoots,
  scope: PiEcosystemScope,
  kind: PiEcosystemResourceKind | 'root'
): string | null {
  const base = scope === 'user' ? roots.agentDir : roots.projectPiDir
  if (!base) {
    return null
  }
  return kind === 'root' ? base : join(base, RESOURCE_DIRECTORY_NAMES[kind])
}
