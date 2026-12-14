import { isAbsolute } from 'node:path'
import type { StructuredAgentSessionLogger } from '../../../native-chat/agent-session-wire/host/structured-agent-session-logger'
import type { PiRpcSession } from '../rpc-session'
import { writePiSessionNameAtRest } from './pi-session-rename'
import {
  createPiRpcSessionTreeApi,
  type PiRpcSessionTreeApi,
  type PiRpcSessionTreeState
} from './rpc-session-tree-api'
import type { PiRpcTreeResult } from './rpc-session-tree'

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

export function readPiSessionTreeState(
  api: PiRpcSessionTreeApi | null
): Promise<PiRpcTreeResult<PiRpcSessionTreeState>> {
  return api?.readState() ?? Promise.resolve({ ok: false, reason: 'not-live' })
}

/** Live Pi owns its rename RPC; an idle chat appends Pi's session_info entry at rest. */
export async function renamePiProviderSession(input: {
  session: Pick<PiRpcSession, 'connection' | 'openedLink'> | undefined
  api: PiRpcSessionTreeApi | null
  sessionId: string
  providerSessionId: string
  name: string
  logger: StructuredAgentSessionLogger
}): Promise<void> {
  const { session, api, providerSessionId, name, logger } = input
  if (session && !session.connection.closed) {
    if (session.openedLink?.handle.nativeId === providerSessionId) {
      await api?.setSessionName(name)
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
