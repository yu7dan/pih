import { realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { isWslUncPath } from '../../../shared/file-access/wsl-paths'

/** Where each transcript agent's session tree sits under a home dir (host or WSL guest). */
export const AGENT_SESSION_HOME_SEGMENTS = {
  pi: [['.pi', 'agent', 'sessions']]
} as const satisfies Record<string, readonly (readonly string[])[]>

export type SessionHomeAgent = keyof typeof AGENT_SESSION_HOME_SEGMENTS

export function wslHomeSessionDirs(
  agent: SessionHomeAgent,
  wslHomeDirs: readonly string[],
  joinUnderHome: (home: string, ...segments: string[]) => string = join
): string[] {
  return wslHomeDirs.flatMap((homeDir) =>
    AGENT_SESSION_HOME_SEGMENTS[agent].map((segments) => joinUnderHome(homeDir, ...segments))
  )
}

export function uniqueDirs(dirs: readonly string[]): string[] {
  return dirs.filter((dir, index) => dirs.indexOf(dir) === index)
}

/** Maps the first spelling of each directory to the later roots that resolve (symlink or junction) to it. */
export async function realDirAliases(dirs: readonly string[]): Promise<Map<string, string[]>> {
  const keys = await Promise.all(
    dirs.map(async (dir) => (isWslUncPath(dir) ? dir : realpath(dir).catch(() => dir)))
  )
  const aliases = new Map<string, string[]>()
  for (const [index, dir] of dirs.entries()) {
    const first = dirs[keys.indexOf(keys[index])]
    if (first === dir) {
      aliases.set(dir, aliases.get(dir) ?? [])
    } else {
      aliases.get(first)?.push(dir)
    }
  }
  return aliases
}

export function normalizedWslHomeDirs(homeDirs: readonly string[] | undefined): string[] {
  const seen = new Set<string>()
  const unique: string[] = []
  for (const homeDir of homeDirs ?? []) {
    const trimmed = homeDir.trim()
    if (!trimmed || seen.has(trimmed)) {
      continue
    }
    seen.add(trimmed)
    unique.push(trimmed)
  }
  return unique
}

export function sessionRootDirs(
  hostRootDir: string,
  wslHomeDirs: readonly string[],
  segments: readonly string[]
): string[] {
  return [hostRootDir, ...wslHomeDirs.map((homeDir) => join(homeDir, ...segments))]
}
