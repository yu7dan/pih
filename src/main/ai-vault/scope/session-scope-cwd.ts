import type { AiVaultAgent } from '../../../shared/ai-vault/contracts/ai-vault-types'
import { noteAiVaultScanContentRead } from '../scan-lifecycle/ai-vault-scan-progress'
import {
  openTranscriptReadStream,
  readTranscriptSlice
} from '../../native-chat/transcript-filesystem/wsl-transcript-fs-access'
import {
  isZstdTranscriptPath,
  readZstdTranscriptSlice,
  zstdTranscriptStream
} from '../../native-chat/transcript-streaming/transcript-zstd-decompression'
import { PI_CWD_BUCKET_LAYOUT, type CwdBucketLayout } from './session-cwd-bucket-layouts'
import type {
  AiVaultScanOptions,
  FileWithMtime,
  SessionFileCandidate
} from '../session-scanner-types'
import { extractString } from '../../../shared/text/trimmed-string'
import { parseJsonObject } from '../parsing/session-json-object'

type HeadRecord = Record<string, unknown>

export type ScopeCwdRead = { cwd: string | null } | null

export type SessionScopeCwdSource =
  | { kind: 'bucket'; layout: CwdBucketLayout }
  | {
      kind: 'read'
      readCwd: (candidate: SessionFileCandidate, signal?: AbortSignal) => Promise<ScopeCwdRead>
    }
  | { kind: 'parse' }
  | { kind: 'none' }

export async function matchesScopeCwd(
  candidate: SessionFileCandidate,
  cwd: string | null,
  inScope: (cwd: string | null, filePath: string) => boolean,
  _signal?: AbortSignal
): Promise<boolean> {
  return inScope(cwd, candidate.file.path)
}

export const AI_VAULT_SCOPE_CWD_SOURCES: Record<AiVaultAgent, SessionScopeCwdSource> = {
  pi: { kind: 'bucket', layout: PI_CWD_BUCKET_LAYOUT }
}

export function scopeOnlyScan(
  options: Pick<AiVaultScanOptions, 'scopePaths' | 'scopeOnly'>
): boolean {
  return options.scopeOnly === true && (options.scopePaths?.length ?? 0) > 0
}

export function scopeWalksAgentFiles(
  agent: AiVaultAgent,
  scopePaths: readonly string[] | undefined
): boolean {
  const kind = AI_VAULT_SCOPE_CWD_SOURCES[agent].kind
  return (scopePaths?.length ?? 0) > 0 && (kind === 'read' || kind === 'parse')
}

const HEAD_READ_BYTES = 8 * 1024
const HEAD_WIDENED_READ_BYTES = 64 * 1024

export async function readTranscriptHeadCwd(
  file: FileWithMtime,
  source: { cwdOf: (record: HeadRecord) => unknown; firstReadBytes?: number },
  signal?: AbortSignal
): Promise<string | null> {
  const { cwdOf } = source
  let cwd: string | null = null
  const first = source.firstReadBytes ?? HEAD_READ_BYTES
  for (const length of first < HEAD_WIDENED_READ_BYTES
    ? [first, HEAD_WIDENED_READ_BYTES]
    : [first]) {
    let head: Buffer
    try {
      head = isZstdTranscriptPath(file.path)
        ? await readZstdTranscriptSlice(
            zstdTranscriptStream(openTranscriptReadStream(file.path, {}, 'scan', signal)),
            length
          )
        : await readTranscriptSlice(file.path, 0, length, 'scan', signal)
    } catch (error) {
      if (signal?.aborted) {
        throw error
      }
      return null
    }
    noteAiVaultScanContentRead(signal, head.length)
    const lines = head.toString('utf8').split(/\r?\n/)
    const complete = head.length < length ? lines : lines.slice(0, -1)
    cwd = firstHeadCwd(complete, cwdOf)
    if (cwd !== null || head.length < length) {
      break
    }
  }
  return cwd
}

function firstHeadCwd(
  lines: readonly string[],
  cwdOf: (record: HeadRecord) => unknown
): string | null {
  for (const line of lines) {
    const record = parseJsonObject(line)
    const cwd = record ? extractString(cwdOf(record)) : null
    if (cwd) {
      return cwd
    }
  }
  return null
}
