import type {
  AiVaultScanOptions,
  FileWithMtime,
  SessionFileCandidate,
  SessionFileChoice,
  SessionFileDiscovery
} from '../session-scanner-types'

export function discoveryFileCandidates(
  discovery: SessionFileDiscovery,
  files: readonly FileWithMtime[],
  options: AiVaultScanOptions
): SessionFileCandidate[] {
  return files.map((file) => ({
    agent: discovery.agent,
    file,
    codexHome: null,
    ...(discovery.orcaJournal && options.folderWorkspacePathsById
      ? { folderWorkspacePathsById: options.folderWorkspacePathsById }
      : {})
  }))
}

export function dropCodexHardlinkAliases(
  candidates: SessionFileCandidate[]
): SessionFileCandidate[] {
  return candidates
}

export async function sessionCandidatesFromDiscoveries(
  discoveries: SessionFileDiscovery[],
  options: AiVaultScanOptions
): Promise<SessionFileChoice[]> {
  return discoveries
    .flatMap((discovery) => discoveryFileCandidates(discovery, discovery.files, options))
    .sort((left, right) => right.file.mtimeMs - left.file.mtimeMs)
}
