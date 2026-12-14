import { isAbsolute } from 'node:path'
import type { StructuredAgentSessionLogger } from '../../../native-chat/agent-session-wire/host/structured-agent-session-logger'
import type { PiRpcSession } from '../rpc-session'
import type {
  StructuredAgentSessionTreeEntry,
  StructuredAgentSessionTreeParams,
  StructuredAgentSessionTreeResult,
  StructuredAgentSessionTreeNode
} from '../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-tree-params'
import { writePiSessionNameAtRest } from './pi-session-rename'
import { createPiRpcSessionTreeApi, type PiRpcSessionTreeApi } from './rpc-session-tree-api'
import {
  negotiatePiRpcTreeCapabilities,
  type PiRpcTreeNode,
  type PiRpcTreeEntry
} from './rpc-session-tree'

const versionsBySession = new WeakMap<object, string | null>()

export function rememberPiSessionVersion(
  session: object,
  version: string | null | undefined
): void {
  versionsBySession.set(session, version ?? null)
}

export function piSessionTreeApiFor(
  session: Pick<PiRpcSession, 'connection' | 'openedLink'> | undefined
): PiRpcSessionTreeApi | null {
  if (!session || session.connection.closed || !session.openedLink) {
    return null
  }
  return createPiRpcSessionTreeApi(session.connection, {
    version: versionsBySession.get(session) ?? null,
    timeoutMs: 5_000
  })
}

function toWireEntry(entry: PiRpcTreeEntry): StructuredAgentSessionTreeEntry {
  return { ...entry, parentId: entry.parentId ?? null }
}

function toWireNodes(nodes: readonly PiRpcTreeNode[]): StructuredAgentSessionTreeNode[] {
  const roots: StructuredAgentSessionTreeNode[] = []
  const stack: { source: PiRpcTreeNode; target: StructuredAgentSessionTreeNode[] }[] = []
  for (let index = nodes.length - 1; index >= 0; index--) {
    stack.push({ source: nodes[index]!, target: roots })
  }
  while (stack.length > 0) {
    const { source, target } = stack.pop()!
    const node: StructuredAgentSessionTreeNode = {
      entry: toWireEntry(source.entry),
      children: []
    }
    if (source.label !== undefined) {
      node.label = source.label
    }
    if (source.labelTimestamp !== undefined) {
      node.labelTimestamp = source.labelTimestamp
    }
    target.push(node)
    for (let index = source.children.length - 1; index >= 0; index--) {
      stack.push({ source: source.children[index]!, target: node.children })
    }
  }
  return roots
}

function failed(result: {
  reason: StructuredAgentSessionTreeResultFailure
  message?: string
}): StructuredAgentSessionTreeResult {
  return {
    ok: false,
    reason: result.reason,
    ...(result.message === undefined ? {} : { message: result.message })
  }
}

type StructuredAgentSessionTreeResultFailure = Extract<
  StructuredAgentSessionTreeResult,
  { ok: false }
>['reason']

export async function runPiSessionTree(
  session: Pick<PiRpcSession, 'connection' | 'openedLink'> | undefined,
  input: StructuredAgentSessionTreeParams
): Promise<StructuredAgentSessionTreeResult> {
  const capabilities = negotiatePiRpcTreeCapabilities(versionsBySession.get(session ?? {}))
  const api = piSessionTreeApiFor(session)
  if (!api) {
    return { ok: false, reason: 'not-live' }
  }
  switch (input.action) {
    case 'state': {
      const result = await api.readState()
      if (!result.ok) {
        return failed(result)
      }
      const { tree, leafId, summary } = result.value
      return {
        ok: true,
        action: 'state',
        value: {
          tree: toWireNodes(tree),
          leafId,
          activeBranch: summary.activeBranch.map(toWireEntry),
          stats: summary.stats,
          capabilities: {
            version: capabilities.version,
            tree: capabilities.tree,
            fork: capabilities.fork,
            selectLeaf: capabilities.selectLeaf,
            setLeaf: capabilities.setLeaf,
            setLabel: capabilities.setLabel,
            rewind: capabilities.rewind
          },
          actions: {
            selectLeaf: capabilities.selectLeaf,
            fork: capabilities.fork,
            rewind: capabilities.rewind,
            setLabel: capabilities.setLabel
          }
        }
      }
    }
    case 'entries': {
      const result = await api.readEntries(input.since ?? null)
      if (!result.ok) {
        return failed(result)
      }
      return {
        ok: true,
        action: 'entries',
        value: {
          entries: result.value.entries.map(toWireEntry),
          leafId: result.value.leafId
        }
      }
    }
    case 'forkMessages': {
      const result = await api.readForkMessages()
      return result.ok ? { ok: true, action: 'forkMessages', value: result.value } : failed(result)
    }
    case 'fork': {
      const result = await api.fork(input.entryId)
      return result.ok ? { ok: true, action: 'fork', value: result.value } : failed(result)
    }
    case 'selectLeaf': {
      const result = await api.selectLeaf(input.entryId)
      return result.ok ? { ok: true, action: 'selectLeaf', value: result.value } : failed(result)
    }
    case 'setLabel': {
      const result = await api.setLabel(input.entryId, input.label)
      return result.ok ? { ok: true, action: 'setLabel', value: result.value } : failed(result)
    }
    case 'rewind': {
      return { ok: false, reason: 'unsupported', message: 'Rewind is handled by the host.' }
    }
    case 'clone': {
      const result = await api.clone()
      return result.ok ? { ok: true, action: 'clone', value: result.value } : failed(result)
    }
    case 'switchSession': {
      const result = await api.switchSession(input.sessionPath)
      return result.ok ? { ok: true, action: 'switchSession', value: result.value } : failed(result)
    }
    case 'newSession': {
      const result = await api.newSession(input.parentSession)
      return result.ok ? { ok: true, action: 'newSession', value: result.value } : failed(result)
    }
    case 'exportHtml': {
      const result = await api.exportHtml(input.outputPath)
      return result.ok ? { ok: true, action: 'exportHtml', value: result.value } : failed(result)
    }
    case 'setSessionName': {
      const result = await api.setSessionName(input.name)
      return result.ok
        ? { ok: true, action: 'setSessionName', value: result.value }
        : failed(result)
    }
  }
}

/** Live Pi owns its rename RPC; an idle chat appends Pi's session_info entry at rest. */
export async function renamePiProviderSession(input: {
  session: Pick<PiRpcSession, 'connection' | 'openedLink'> | undefined
  sessionId: string
  providerSessionId: string
  name: string
  logger: StructuredAgentSessionLogger
}): Promise<void> {
  const { session, providerSessionId, name, logger } = input
  if (session && !session.connection.closed) {
    if (session.openedLink?.handle.nativeId === providerSessionId) {
      await piSessionTreeApiFor(session)?.setSessionName(name)
    }
    return
  }
  if (!isAbsolute(providerSessionId)) {
    return
  }
  const wrote = await writePiSessionNameAtRest({ sessionFile: providerSessionId, name })
  if (!wrote.ok && wrote.reason === 'write-failed') {
    logger.warn('Pi session name could not be written at rest', {
      scope: 'pi-session-rename',
      sessionId: input.sessionId,
      error: wrote.message ?? wrote.reason
    })
  }
}
