import { piRpcTreeCommandSupported, type PiRpcTreeCommand } from './rpc-session-tree-capabilities'
import {
  parsePiRpcCancelledAnswer,
  parsePiRpcEntriesAnswer,
  parsePiRpcExportHtmlAnswer,
  parsePiRpcForkAnswer,
  parsePiRpcForkMessagesAnswer,
  parsePiRpcTreeAnswer,
  type PiRpcCancelledAnswer,
  type PiRpcEntriesAnswer,
  type PiRpcExportHtmlAnswer,
  type PiRpcForkAnswer,
  type PiRpcForkMessage,
  type PiRpcRequestOptions,
  type PiRpcTreeAnswer,
  type PiRpcTreeResult
} from './rpc-session-tree-schema'
import type { PiRpcConnection } from '../rpc-session-contracts'

export * from './rpc-session-tree-capabilities'
export * from './rpc-session-tree-schema'
export * from './rpc-session-tree-summary'

type PiRpcTreeConnection = Pick<PiRpcConnection, 'request'>

function isUnsupportedRpcError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /unknown command|not supported|unsupported|not implemented/i.test(error.message)
  )
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function requestTreeCommand<T>(
  connection: PiRpcTreeConnection,
  command: PiRpcTreeCommand,
  params: Record<string, unknown>,
  parse: (raw: unknown) => T | null,
  options: PiRpcRequestOptions
): Promise<PiRpcTreeResult<T>> {
  if (!piRpcTreeCommandSupported(command, options.version)) {
    return { ok: false, reason: 'unsupported' }
  }
  try {
    const raw = await connection.request(command, params, {
      oversizedReply: 'reject',
      ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs })
    })
    const value = parse(raw)
    return value === null ? { ok: false, reason: 'invalid' } : { ok: true, value }
  } catch (error) {
    return {
      ok: false,
      reason: isUnsupportedRpcError(error) ? 'unsupported' : 'unavailable',
      message: errorMessage(error)
    }
  }
}

/** Read-only tree snapshot; never throws on older Pi or missing entries. */
export function readPiRpcTree(
  connection: PiRpcTreeConnection,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcTreeAnswer>> {
  return requestTreeCommand(connection, 'get_tree', {}, parsePiRpcTreeAnswer, options)
}

/** Read-only entry list, optionally after a durable cursor; never throws. */
export function readPiRpcEntries(
  connection: PiRpcTreeConnection,
  since: string | null = null,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcEntriesAnswer>> {
  return requestTreeCommand(
    connection,
    'get_entries',
    since === null ? {} : { since },
    parsePiRpcEntriesAnswer,
    options
  )
}

export function readPiRpcForkMessages(
  connection: PiRpcTreeConnection,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcForkMessage[]>> {
  return requestTreeCommand(
    connection,
    'get_fork_messages',
    {},
    parsePiRpcForkMessagesAnswer,
    options
  )
}

export function forkPiRpcSession(
  connection: PiRpcTreeConnection,
  entryId: string,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcForkAnswer>> {
  return requestTreeCommand(connection, 'fork', { entryId }, parsePiRpcForkAnswer, options)
}

export function clonePiRpcSession(
  connection: PiRpcTreeConnection,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>> {
  return requestTreeCommand(connection, 'clone', {}, parsePiRpcCancelledAnswer, options)
}

export function switchPiRpcSession(
  connection: PiRpcTreeConnection,
  sessionPath: string,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>> {
  return requestTreeCommand(
    connection,
    'switch_session',
    { sessionPath },
    parsePiRpcCancelledAnswer,
    options
  )
}

export function newPiRpcSession(
  connection: PiRpcTreeConnection,
  parentSession?: string,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>> {
  return requestTreeCommand(
    connection,
    'new_session',
    parentSession === undefined ? {} : { parentSession },
    parsePiRpcCancelledAnswer,
    options
  )
}

export function exportPiRpcHtml(
  connection: PiRpcTreeConnection,
  outputPath?: string,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcExportHtmlAnswer>> {
  return requestTreeCommand(
    connection,
    'export_html',
    outputPath === undefined ? {} : { outputPath },
    parsePiRpcExportHtmlAnswer,
    options
  )
}

export function setPiRpcSessionName(
  connection: PiRpcTreeConnection,
  name: string,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<{ name: string }>> {
  return requestTreeCommand(connection, 'set_session_name', { name }, () => ({ name }), options)
}

export function selectPiRpcLeaf(
  connection: PiRpcTreeConnection,
  entryId: string,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>> {
  return requestTreeCommand(connection, 'set_leaf', { entryId }, parsePiRpcCancelledAnswer, options)
}

export function setPiRpcEntryLabel(
  connection: PiRpcTreeConnection,
  entryId: string,
  label: string | null,
  options: PiRpcRequestOptions = {}
): Promise<PiRpcTreeResult<{ entryId: string; label: string | null }>> {
  return requestTreeCommand(
    connection,
    'set_label',
    { entryId, label },
    () => ({ entryId, label }),
    options
  )
}
