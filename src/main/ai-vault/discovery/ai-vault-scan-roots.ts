import { LOCAL_EXECUTION_HOST_ID } from '../../../shared/execution-host/execution-host'
import { getCachedWslDistros, hasCachedWslDistros } from '../../wsl/discovery/distro-catalog'
import {
  listLastKnownRunningWslHomeDirs,
  readRunningWslHomeDirsUnlessStopped
} from '../../wsl/discovery/wsl-home-unless-stopped'
import type { AiVaultScanOptions } from '../session-scanner-types'
import { journalDomainDatabasePath } from '../../native-chat/agent-session-journal/database/journal-host-database'
import { getProfileUserDataPath } from '../../orca-profiles/profile-storage-paths'
import { getAiVaultSessionSources } from './ai-vault-session-sources-registry'

export {
  configureAiVaultSessionSources,
  resetAiVaultSessionSourcesForTests,
  type AiVaultSessionSources
} from './ai-vault-session-sources-registry'

type LocalAiVaultScanRoots = Required<
  Pick<AiVaultScanOptions, 'additionalCodexSessionsDirs' | 'wslHomeDirs'>
> &
  Pick<AiVaultScanOptions, 'executionHostId' | 'orcaJournalDbPath' | 'folderWorkspacePathsById'>

export async function localAiVaultScanRoots(): Promise<LocalAiVaultScanRoots> {
  return (await resolveLocalAiVaultScanRoots()).roots
}

export async function localSessionSearchScanRoots(): Promise<LocalAiVaultScanRoots> {
  return (await resolveLocalAiVaultScanRoots()).roots
}

export async function resolveLocalAiVaultScanRoots(): Promise<{
  roots: LocalAiVaultScanRoots
  wslConfirmed: boolean
}> {
  const wsl = await scanWslHomeDirs()
  return {
    wslConfirmed: wsl.confirmed,
    roots: {
      additionalCodexSessionsDirs: [],
      wslHomeDirs: wsl.homes,
      orcaJournalDbPath: journalDomainDatabasePath(getProfileUserDataPath()),
      ...(getAiVaultSessionSources().getFolderWorkspacePathsById
        ? { folderWorkspacePathsById: getAiVaultSessionSources().getFolderWorkspacePathsById!() }
        : {}),
      executionHostId: LOCAL_EXECUTION_HOST_ID
    }
  }
}

export function configuredAdditionalCodexHomePaths(): readonly string[] {
  return []
}

async function scanWslHomeDirs(): Promise<{ homes: string[]; confirmed: boolean }> {
  if (
    process.platform !== 'win32' ||
    (hasCachedWslDistros() && getCachedWslDistros()?.length === 0)
  ) {
    return { homes: [], confirmed: true }
  }
  return readRunningWslHomeDirsUnlessStopped()
}

export async function getAiVaultWslScanHomeDirs(): Promise<string[]> {
  return (await scanWslHomeDirs()).homes
}

export async function getAiVaultWslHomeDirs(): Promise<string[]> {
  if (
    process.platform !== 'win32' ||
    (hasCachedWslDistros() && getCachedWslDistros()?.length === 0)
  ) {
    return []
  }
  return listLastKnownRunningWslHomeDirs()
}
