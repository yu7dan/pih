import type { PiRpcConnection } from '../rpc-session-contracts'
import {
  clonePiRpcSession,
  exportPiRpcHtml,
  forkPiRpcSession,
  newPiRpcSession,
  selectPiRpcLeaf,
  setPiRpcEntryLabel,
  readPiRpcEntries,
  readPiRpcForkMessages,
  readPiRpcTree,
  setPiRpcSessionName,
  switchPiRpcSession,
  type PiRpcCancelledAnswer,
  type PiRpcEntriesAnswer,
  type PiRpcExportHtmlAnswer,
  type PiRpcForkAnswer,
  type PiRpcForkMessage,
  type PiRpcRequestOptions,
  type PiRpcTreeAnswer,
  type PiRpcTreeResult
} from './rpc-session-tree'
import { summarizePiRpcTreeAnswer, type PiRpcTreeSummary } from './rpc-session-tree-summary'

export type PiRpcSessionTreeState = PiRpcTreeAnswer & { summary: PiRpcTreeSummary }

export type PiRpcSessionTreeApi = {
  readTree(): Promise<PiRpcTreeResult<PiRpcTreeAnswer>>
  readState(): Promise<PiRpcTreeResult<PiRpcSessionTreeState>>
  readEntries(since?: string | null): Promise<PiRpcTreeResult<PiRpcEntriesAnswer>>
  readForkMessages(): Promise<PiRpcTreeResult<PiRpcForkMessage[]>>
  fork(entryId: string): Promise<PiRpcTreeResult<PiRpcForkAnswer>>
  selectLeaf(entryId: string): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>>
  setLabel(
    entryId: string,
    label: string | null
  ): Promise<PiRpcTreeResult<{ entryId: string; label: string | null }>>
  clone(): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>>
  switchSession(sessionPath: string): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>>
  newSession(parentSession?: string): Promise<PiRpcTreeResult<PiRpcCancelledAnswer>>
  exportHtml(outputPath?: string): Promise<PiRpcTreeResult<PiRpcExportHtmlAnswer>>
  setSessionName(name: string): Promise<PiRpcTreeResult<{ name: string }>>
}

/** Version-gated session tree/fork surface for a live Pi connection. */
export function createPiRpcSessionTreeApi(
  connection: Pick<PiRpcConnection, 'request'>,
  options: PiRpcRequestOptions = {}
): PiRpcSessionTreeApi {
  const requestOptions = (): PiRpcRequestOptions => ({
    ...options,
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs })
  })
  return {
    readTree: () => readPiRpcTree(connection, requestOptions()),
    readState: async () => {
      const result = await readPiRpcTree(connection, requestOptions())
      return result.ok
        ? { ok: true, value: { ...result.value, summary: summarizePiRpcTreeAnswer(result.value) } }
        : result
    },
    readEntries: (since = null) => readPiRpcEntries(connection, since, requestOptions()),
    readForkMessages: () => readPiRpcForkMessages(connection, requestOptions()),
    fork: (entryId) => forkPiRpcSession(connection, entryId, requestOptions()),
    selectLeaf: (entryId) => selectPiRpcLeaf(connection, entryId, requestOptions()),
    setLabel: (entryId, label) => setPiRpcEntryLabel(connection, entryId, label, requestOptions()),
    clone: () => clonePiRpcSession(connection, requestOptions()),
    switchSession: (sessionPath) => switchPiRpcSession(connection, sessionPath, requestOptions()),
    newSession: (parentSession) => newPiRpcSession(connection, parentSession, requestOptions()),
    exportHtml: (outputPath) => exportPiRpcHtml(connection, outputPath, requestOptions()),
    setSessionName: (name) => setPiRpcSessionName(connection, name, requestOptions())
  }
}
