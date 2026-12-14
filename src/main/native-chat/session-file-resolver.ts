import { homedir } from 'node:os'
import { join } from 'node:path'
import type { AgentType } from '../../shared/agent-status/contracts/agent-status-types'
import { isWslUncPath } from '../../shared/file-access/wsl-paths'
import { resolveAbsoluteDirOverride } from '../../shared/file-access/absolute-dir-override'
import {
  needsWslHostResolution,
  toHostReadableTranscriptPath
} from './transcript-discovery/host-readable-transcript-path'
import { findWslSessionPath } from './transcript-discovery/wsl-session-path-scan'
import {
  findHostSessionFile,
  type HostSessionLookupOptions
} from './transcript-discovery/session-file-host-lookup'
import { parseSshTranscriptPath } from './transcript-filesystem/ssh-transcript-path'
import { wslTranscriptFsRefusal } from './transcript-filesystem/wsl-transcript-fs-error'
import type { WslTranscriptFsError } from './transcript-filesystem/wsl-transcript-fs-error'

export function hostCodexSessionsDirs(): string[] {
  return []
}

export type ResolveSessionFileOptions = {
  strictErrors?: boolean
  assertCurrent?: () => void
  claudeProjectsDir?: string
  cwd?: string
  codexSessionsDirs?: string[]
  includeCompressedCodex?: boolean
  copilotSessionsDir?: string
  grokSessionsDir?: string
  ompSessionsDir?: string
  piSessionsDir?: string
  transcriptPath?: string
  wslDistro?: string
}

function isAcceptedHookTranscriptPath(path: string): boolean {
  return path.toLowerCase().endsWith('.jsonl')
}

function piSessionsHostDirs(override?: string): string[] {
  if (override) {
    return [override]
  }
  const defaultAgentDir = join(homedir(), '.pi', 'agent')
  const agentDir = resolveAbsoluteDirOverride(process.env.PI_CODING_AGENT_DIR, defaultAgentDir)
  return [join(agentDir, 'sessions')]
}

/** Prefer hook paths, then Pi ID lookup; null means no matching transcript. */
export async function resolveSessionFilePath(
  agent: AgentType,
  sessionId: string,
  options: ResolveSessionFileOptions = {},
  signal?: AbortSignal
): Promise<string | null> {
  signal?.throwIfAborted()
  if (agent !== 'pi') {
    return null
  }
  let unavailable: WslTranscriptFsError | undefined
  const hookPath = options.transcriptPath?.trim()
  const jsonlHookPath = hookPath && isAcceptedHookTranscriptPath(hookPath) ? hookPath : undefined
  if (hookPath && parseSshTranscriptPath(hookPath)) {
    return jsonlHookPath ?? null
  }
  if (jsonlHookPath) {
    try {
      const hostReadable = await toHostReadableTranscriptPath(jsonlHookPath, {
        signal,
        wslDistro: options.wslDistro
      })
      if (hostReadable) {
        return hostReadable
      }
    } catch (error) {
      signal?.throwIfAborted()
      unavailable = wslTranscriptFsRefusal(error)
    }
  }
  if (hookPath && needsWslHostResolution(hookPath)) {
    if (unavailable) {
      throw unavailable
    }
    return null
  }
  if (options.wslDistro?.trim()) {
    if (unavailable) {
      throw unavailable
    }
    return null
  }
  const trimmedId = sessionId.trim()
  if (!trimmedId) {
    return null
  }
  const resolved = await findFirstInDirs(
    trimmedId,
    piSessionsHostDirs(options.piSessionsDir ?? options.ompSessionsDir),
    {
      signal,
      assertCurrent: options.assertCurrent,
      strictErrors: options.strictErrors
    }
  )
  if (!resolved && unavailable) {
    throw unavailable
  }
  return resolved
}

async function findFirstInDirs(
  sessionId: string,
  dirs: readonly string[],
  options: HostSessionLookupOptions
): Promise<string | null> {
  const { signal, strictErrors } = options
  let unavailable: WslTranscriptFsError | undefined
  for (const dir of dirs) {
    try {
      const hit = isWslUncPath(dir)
        ? await findWslSessionPath('pi', dir, sessionId, signal)
        : await findHostSessionFile('pi', dir, sessionId, options)
      if (hit) {
        return hit
      }
    } catch (error) {
      signal?.throwIfAborted()
      if (strictErrors) {
        throw error
      }
      unavailable = wslTranscriptFsRefusal(error)
    }
  }
  if (unavailable) {
    throw unavailable
  }
  return null
}
