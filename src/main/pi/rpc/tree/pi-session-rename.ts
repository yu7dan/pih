import { randomBytes } from 'node:crypto'
import { open } from 'node:fs/promises'
import { readPiSessionHeader } from '../launch/pi-session-header'
import { readPiSessionLastEntryId } from '../history/rpc-session-file-tail'

const TRAILING_READ_BYTES = 1024 * 1024

export type PiSessionNameWriteResult =
  | { ok: true; entryId: string; sessionFile: string; name: string }
  | {
      ok: false
      reason: 'missing' | 'mismatch' | 'invalid' | 'write-failed'
      message?: string
    }

/** Pi sanitizes names the same way before appending session_info. */
export function sanitizePiSessionName(name: string): string {
  return name.replace(/[\r\n]+/g, ' ').trim()
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Append Pi's own session_info rename entry without rewriting prior append-only entries. */
export async function writePiSessionNameAtRest(input: {
  sessionFile: string
  name: string
  expectedSessionId?: string
}): Promise<PiSessionNameWriteResult> {
  let header: Awaited<ReturnType<typeof readPiSessionHeader>>
  try {
    header = await readPiSessionHeader(input.sessionFile)
  } catch (error) {
    return { ok: false, reason: 'invalid', message: errorMessage(error) }
  }
  if (header === null) {
    return { ok: false, reason: 'missing' }
  }
  if (input.expectedSessionId !== undefined && header.id !== input.expectedSessionId) {
    return { ok: false, reason: 'mismatch' }
  }
  const name = sanitizePiSessionName(input.name)
  let lastId: string | null
  try {
    lastId =
      (await readPiSessionLastEntryId(input.sessionFile)) ??
      (await readUnterminatedTrailingEntryId(input.sessionFile))
  } catch (error) {
    return { ok: false, reason: 'write-failed', message: errorMessage(error) }
  }
  let entryId = randomBytes(4).toString('hex')
  while (entryId === lastId) {
    entryId = randomBytes(4).toString('hex')
  }
  const entry = {
    type: 'session_info',
    id: entryId,
    parentId: lastId,
    timestamp: new Date().toISOString(),
    name
  }
  let handle: Awaited<ReturnType<typeof open>> | undefined
  try {
    handle = await open(input.sessionFile, 'r+')
    const stats = await handle.stat()
    if (stats.size === 0) {
      return { ok: false, reason: 'invalid', message: 'Pi session header is missing' }
    }
    const lastByte = Buffer.alloc(1)
    await handle.read(lastByte, 0, 1, stats.size - 1)
    const separator = lastByte[0] === 0x0a ? '' : '\n'
    await handle.write(`${separator}${JSON.stringify(entry)}\n`, stats.size, 'utf8')
    await handle.sync().catch(() => undefined)
  } catch (error) {
    return {
      ok: false,
      reason: isNotFound(error) ? 'missing' : 'write-failed',
      message: errorMessage(error)
    }
  } finally {
    await handle?.close().catch(() => undefined)
  }
  return { ok: true, entryId, sessionFile: input.sessionFile, name }
}

/** A complete JSON entry without its final newline still anchors the appended name entry. */
async function readUnterminatedTrailingEntryId(file: string): Promise<string | null> {
  let handle: Awaited<ReturnType<typeof open>> | undefined
  try {
    handle = await open(file, 'r')
    const size = (await handle.stat()).size
    if (size === 0) {
      return null
    }
    const length = Math.min(size, TRAILING_READ_BYTES)
    const buffer = Buffer.alloc(length)
    await handle.read(buffer, 0, length, size - length)
    const text = buffer.toString('utf8')
    if (text.endsWith('\n')) {
      return null
    }
    const line = text.slice(text.lastIndexOf('\n') + 1)
    try {
      const record: unknown = JSON.parse(line)
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        return null
      }
      const { id, type } = record as Record<string, unknown>
      return typeof id === 'string' && id.length > 0 && type !== 'session' ? id : null
    } catch {
      return null
    }
  } catch {
    return null
  } finally {
    await handle?.close().catch(() => undefined)
  }
}
