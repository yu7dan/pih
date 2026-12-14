import { readdir } from 'node:fs/promises'
import { forEachSessionFile } from '../../ai-vault/discovery/session-scanner-discovery'
import { SESSION_FILE_ID_LAYOUTS, type SessionIdLookupAgent } from './session-file-id-layouts'

export type HostSessionLookupOptions = {
  cwd?: string
  signal?: AbortSignal
  strictErrors?: boolean
  assertCurrent?: () => void
  includeCompressed?: boolean
}

export async function findHostSessionFile(
  agent: SessionIdLookupAgent,
  root: string,
  sessionId: string,
  options: HostSessionLookupOptions
): Promise<string | null> {
  const { signal, strictErrors, assertCurrent } = options
  const { fileMatchesId, directoryPredicate } = SESSION_FILE_ID_LAYOUTS[agent]
  const wanted = (id: string): boolean => id === sessionId
  const found = new AbortController()
  let hit: string | null = null
  try {
    await forEachSessionFile(
      root,
      agent,
      [],
      {
        extensions: new Set(['.jsonl']),
        filePredicate: (path) => fileMatchesId(path, sessionId),
        directoryPredicate: directoryPredicate
          ? (name, depth) => directoryPredicate(name, depth, wanted)
          : undefined,
        signal: signal ? AbortSignal.any([signal, found.signal]) : found.signal,
        readDirectory:
          assertCurrent &&
          (async (path) => {
            assertCurrent()
            const entries = await readdir(path, { withFileTypes: true })
            assertCurrent()
            return entries
          }),
        strictErrors
      },
      (path) => {
        hit ??= path
        found.abort()
      }
    )
  } catch (error) {
    if (hit === null || signal?.aborted) {
      throw error
    }
  }
  signal?.throwIfAborted()
  return hit
}
