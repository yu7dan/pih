import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { getAiVaultWslHomeDirs } from '../discovery/ai-vault-scan-roots'
import { invalidateAiVaultSessionListCache } from '../listing/cached-session-list'
import { deleteAiVaultSessionFile, type AiVaultSessionPathRemover } from './session-delete'
import { invalidateSessionParseCacheEntry } from '../parse-cache/session-parse-cache-store'
import { invalidateAiVaultBackgroundCache } from '../scan-service/session-scanner-background'
import type { AiVaultAgent } from '../../../shared/ai-vault/contracts/ai-vault-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../shared/execution-host/execution-host'
import type {
  AiVaultDeleteSessionArgs,
  AiVaultDeleteSessionResult
} from '../../../shared/ai-vault/contracts/ai-vault-session-deletion'
import {
  getRemoteAiVaultSessionDeleteDeps,
  removeAiVaultSessionPathPermanently,
  type HostAiVaultSessionDeleteDeps
} from './ai-vault-remote-delete-registry'

export {
  configureRemoteAiVaultSessionDelete,
  removeAiVaultSessionPathPermanently,
  type HostAiVaultSessionDeleteDeps
} from './ai-vault-remote-delete-registry'

export function deleteAiVaultSessionForRemoteClient(
  args: Omit<AiVaultDeleteSessionArgs, 'executionHostId'>
): Promise<AiVaultDeleteSessionResult> {
  return deleteHostAiVaultSession(
    { ...args, executionHostId: LOCAL_EXECUTION_HOST_ID },
    getRemoteAiVaultSessionDeleteDeps()
  )
}

export async function deleteHostAiVaultSession(
  args: AiVaultDeleteSessionArgs | undefined,
  deps: HostAiVaultSessionDeleteDeps
): Promise<AiVaultDeleteSessionResult> {
  const wslHomeDirs = await getAiVaultWslHomeDirs()
  const agent = args?.agent as AiVaultAgent
  const filePath = args?.filePath ?? ''
  const result = await deleteAiVaultSessionFile(
    {
      agent,
      sessionId: args?.sessionId,
      filePath,
      executionHostId: args?.executionHostId,
      wslHomeDirs
    },
    deps.removePath
  )

  if (result.outcome === 'deleted') {
    const cachePaths = [filePath]
    deps.invalidateMultiHostListCache?.()
    invalidateAiVaultSessionListCache()
    cachePaths.forEach(invalidateSessionParseCacheEntry)
    await (deps.invalidateBackgroundCache ?? invalidateAiVaultBackgroundCache)(cachePaths).catch(
      (error) => {
        console.warn('[ai-vault] background cache invalidation failed:', error)
      }
    )
  }

  return result
}

async function measurePathBytes(path: string): Promise<number> {
  const stats = await lstat(path).catch(() => null)
  if (!stats?.isDirectory()) {
    return stats?.size ?? 0
  }
  const entries = await readdir(path).catch(() => [])
  let total = 0
  for (const entry of entries) {
    total += await measurePathBytes(join(path, entry))
  }
  return total
}

export async function deleteHostAiVaultSessionsPermanently(
  targets: readonly { agent: AiVaultAgent; filePath: string }[],
  shouldDelete: (target: {
    agent: AiVaultAgent
    filePath: string
  }) => Promise<boolean> = async () => true,
  signal?: AbortSignal
): Promise<{ deleted: number; failed: number; freedBytes: number }> {
  const wslHomeDirs = await getAiVaultWslHomeDirs()
  const deletedPaths: string[] = []
  let deleted = 0
  let failed = 0
  let freedBytes = 0
  const removeAndMeasure: AiVaultSessionPathRemover = async (removal) => {
    signal?.throwIfAborted()
    const sizeBytes = await measurePathBytes(removal.path)
    signal?.throwIfAborted()
    await removeAiVaultSessionPathPermanently(removal)
    freedBytes += sizeBytes
  }
  try {
    for (const target of targets) {
      if (signal?.aborted) {
        break
      }
      if (!(await shouldDelete(target))) {
        continue
      }
      const result = await deleteAiVaultSessionFile(
        { ...target, executionHostId: LOCAL_EXECUTION_HOST_ID, wslHomeDirs },
        removeAndMeasure
      )
      if (result.outcome === 'deleted') {
        deleted += 1
        deletedPaths.push(target.filePath)
      } else {
        failed += 1
      }
    }
  } finally {
    await invalidateDeletedAiVaultSessionPaths(deletedPaths)
  }
  return { deleted, failed, freedBytes }
}

export async function invalidateDeletedAiVaultSessionPaths(
  deletedPaths: readonly string[]
): Promise<void> {
  if (deletedPaths.length === 0) {
    return
  }
  const remoteDeleteDeps = getRemoteAiVaultSessionDeleteDeps()
  remoteDeleteDeps.invalidateMultiHostListCache?.()
  invalidateAiVaultSessionListCache()
  for (const path of deletedPaths) {
    invalidateSessionParseCacheEntry(path)
  }
  await (remoteDeleteDeps.invalidateBackgroundCache ?? invalidateAiVaultBackgroundCache)([
    ...deletedPaths
  ]).catch((error) => {
    console.warn('[ai-vault] background cache invalidation failed:', error)
  })
}
