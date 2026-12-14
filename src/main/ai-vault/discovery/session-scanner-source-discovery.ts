import { delimiter } from 'node:path'
import type {
  AiVaultAgent,
  AiVaultScanIssue
} from '../../../shared/ai-vault/contracts/ai-vault-types'
import { discoverFiles } from './session-scanner-discovery'
import { orcaJournalDiscoveries } from '../scanners/orca-journal/session-scanner-orca-journal-sources'
import { AI_VAULT_AGENT_SOURCES, type AiVaultAgentSource } from './session-scanner-agent-sources'
import { normalizedWslHomeDirs, realDirAliases } from './session-scanner-roots'
import { scopeOnlyScan, scopeWalksAgentFiles } from '../scope/session-scope-cwd'
import type { AiVaultScanOptions, SessionFileDiscovery } from '../session-scanner-types'

export async function discoverAiVaultSessionSources(args: {
  options: AiVaultScanOptions
  limitPerAgent: number
  issues: AiVaultScanIssue[]
}): Promise<SessionFileDiscovery[]> {
  const { options, limitPerAgent, issues } = args
  const wslHomeDirs = normalizedWslHomeDirs(options.wslHomeDirs)

  const agents = await Promise.all(
    Object.entries(AI_VAULT_AGENT_SOURCES).flatMap(([agent, source]) =>
      source
        ? [
            agentDiscoveries(
              agent as AiVaultAgent,
              source,
              options,
              wslHomeDirs,
              limitPerAgent,
              issues
            )
          ]
        : []
    )
  )
  const native = agents.flat()
  const journal = await orcaJournalDiscoveries(options, limitPerAgent, issues, native)
  return [...native, ...journal]
}

async function agentDiscoveries(
  agent: AiVaultAgent,
  source: AiVaultAgentSource,
  options: AiVaultScanOptions,
  wslHomeDirs: readonly string[],
  limit: number,
  issues: AiVaultScanIssue[]
): Promise<SessionFileDiscovery[]> {
  const declaredRootDirs = source.rootDirs(options, wslHomeDirs)
  const aliases = source.dedupeRealRootDirs ? await realDirAliases(declaredRootDirs) : null
  const rootDirs = aliases ? [...aliases.keys()] : declaredRootDirs
  if (
    scopeOnlyScan(options) &&
    !scopeWalksAgentFiles(agent, options.scopePaths) &&
    agent !== 'pi'
  ) {
    return rootDirs.map((rootDir) => ({ agent, rootDir, files: [] }))
  }
  const discover = async (rootDir: string): Promise<SessionFileDiscovery> => {
    const discovery = await discoverFiles({
      rootDir,
      limit,
      agent,
      issues,
      extensions: [...source.extensions],
      filePredicate: source.filePredicate,
      selectFiles: source.selectFiles,
      contentDependencyPath: source.contentDependencyPath,
      directoryPredicate: source.directoryPredicate,
      keepScopeFiles: scopeWalksAgentFiles(agent, options.scopePaths),
      statCache: options.statCache,
      signal: options.signal
    })
    const aliasRootDirs = aliases?.get(rootDir)
    return aliasRootDirs?.length ? { ...discovery, aliasRootDirs } : discovery
  }
  return source.mergeRootDiscoveries
    ? [await mergedDiscovery(agent, rootDirs, limit, discover)]
    : Promise.all(rootDirs.map(discover))
}

async function mergedDiscovery(
  agent: AiVaultAgent,
  rootDirs: readonly string[],
  limit: number,
  discover: (rootDir: string) => Promise<SessionFileDiscovery>
): Promise<SessionFileDiscovery> {
  const discoveries = await Promise.all(rootDirs.map(discover))
  const files = discoveries
    .flatMap((discovery) => discovery.files)
    .sort((left, right) => right.mtimeMs - left.mtimeMs)
  const scopeFiles = discoveries.some((discovery) => discovery.scopeFiles)
    ? [...files.slice(limit), ...discoveries.flatMap((discovery) => discovery.scopeFiles ?? [])]
    : undefined
  const aliasRootDirs = discoveries.flatMap((discovery) => discovery.aliasRootDirs ?? [])
  return {
    agent,
    rootDir: rootDirs.join(delimiter),
    files: files.slice(0, limit),
    ...(scopeFiles ? { scopeFiles } : {}),
    ...(aliasRootDirs.length ? { aliasRootDirs } : {})
  }
}
