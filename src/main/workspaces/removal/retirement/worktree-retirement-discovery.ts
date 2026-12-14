import { isWslUncPath } from '../../../../shared/file-access/wsl-paths'
import {
  wslGatedReaddir,
  wslGatedStat
} from '../../../native-chat/transcript-filesystem/wsl-transcript-fs-access'
import type { RetirementScanResult } from './worktree-retirement-backfill-scan'
import { normalizeRetirableGeneratedName } from './retirable-generated-name'

/** Prefer spending an extra name to reissuing a path whose agent history survives. */
export function collectRetiredNamesFromLeafNames(leafNames: Iterable<string>): Set<string> {
  const retired = new Set<string>()
  for (const leafName of leafNames) {
    if (typeof leafName !== 'string' || leafName.length === 0) {
      continue
    }
    const normalized = normalizeRetirableGeneratedName(leafName)
    if (normalized) {
      retired.add(normalized)
    }
  }
  return retired
}

async function readDirectoryNames(path: string): Promise<{ names: string[]; refused: boolean }> {
  try {
    const entries = await wslGatedReaddir(path, 'scan')
    return {
      names: entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name),
      refused: false
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code
    if (code !== 'ENOENT' && code !== 'ENOTDIR') {
      return { names: [], refused: true }
    }
    return { names: [], refused: isWslUncPath(path) && !(await uncRouteIsReachable(path)) }
  }
}

async function uncRouteIsReachable(path: string): Promise<boolean> {
  let current = path
  for (let depth = 0; depth < 8; depth += 1) {
    const parent = current.replace(/[/\\]+[^/\\]+[/\\]*$/, '')
    if (!parent || parent === current || !isWslUncPath(parent)) {
      return false
    }
    try {
      await wslGatedStat(parent, 'scan')
      return true
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | null)?.code
      if (code !== 'ENOENT' && code !== 'ENOTDIR') {
        return false
      }
      current = parent
    }
  }
  return false
}

export async function discoverRetiredWorktreeNames(args: {
  workspaceRoots: readonly string[]
  home?: string
  env?: NodeJS.ProcessEnv
  resolveWslHome?: (distro: string) => Promise<string | null>
}): Promise<RetirementScanResult> {
  const leafNames: string[] = []
  let refused = false
  for (const root of args.workspaceRoots) {
    const listing = await readDirectoryNames(root)
    refused ||= listing.refused
    leafNames.push(...listing.names)
  }
  return { names: collectRetiredNamesFromLeafNames(leafNames), complete: !refused }
}
