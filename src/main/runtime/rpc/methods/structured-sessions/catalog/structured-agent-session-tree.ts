import { defineMethod } from '../../../core'
import {
  StructuredAgentSessionTreeParams,
  type StructuredAgentSessionTreeResult
} from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-tree-params'
import { randomUUID } from 'node:crypto'
import {
  requireInstalledStructuredHost,
  requireStructuredCapability,
  structuredCallerFor
} from '../creation/structured-agent-session-gate'
import { agentSessionProviderHandleChainHead } from '../../../../../../shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle'
import { agentJournalItemKey } from '../../../../../../shared/agent-session/journal/agent-session-journal-item-key'
import { structuredAgentSessionPayloadFingerprint } from '../../../../../../shared/agent-session/lifecycle/operations/structured-agent-session-mutation'

export const STRUCTURED_AGENT_SESSION_TREE_METHODS = [
  defineMethod({
    name: 'agentSession.sessionTree',
    permission: 'workspace',
    share: 'not-shared',
    params: StructuredAgentSessionTreeParams,
    handler: async (params, ctx): Promise<StructuredAgentSessionTreeResult> => {
      const host = await requireInstalledStructuredHost(ctx, params.sessionId)
      const saved = host.deps.store.getRecord(params.sessionId)
      if (!saved) {
        return { ok: false, reason: 'not-live' }
      }
      if (params.action === 'rewind') {
        requireStructuredCapability(ctx)
        return rewindPiTreeEntry(host, params, ctx)
      }
      const run = host.deps.agents.registration(saved.provider)?.adapter.sessionTree
      return run ? run(params) : { ok: false, reason: 'unsupported' }
    }
  })
]

/** Map a Pi tree entry to its journal row and run the existing portable rewind path. */
async function rewindPiTreeEntry(
  host: Awaited<ReturnType<typeof requireInstalledStructuredHost>>,
  params: Extract<StructuredAgentSessionTreeParams, { action: 'rewind' }>,
  ctx: Parameters<typeof structuredCallerFor>[0]
): Promise<StructuredAgentSessionTreeResult> {
  const record = host.deps.store.getRecord(params.sessionId)
  if (!record) {
    return { ok: false, reason: 'not-live' }
  }
  const journal = await host.journalReads(params.sessionId)
  const expectedEpoch = (await journal.cursor()).epoch
  const head = agentSessionProviderHandleChainHead(record.providerHandleChain)?.handle
  const candidates = [params.entryId]
  if (head?.nativeId) {
    candidates.unshift(
      agentJournalItemKey({
        provider: 'legacy',
        agent: 'pi',
        sessionId: head.nativeId,
        recordId: params.entryId
      })
    )
  }
  const canonical = await journal.canonicalItemIds(candidates)
  let itemId: string | undefined
  for (const candidate of canonical) {
    const target = await journal.rewindTarget(candidate.canonicalItemId)
    if (target.eligible) {
      itemId = candidate.canonicalItemId
      break
    }
  }
  if (!itemId) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'That session entry is not a rewindable message.'
    }
  }
  const fence = record.lease.runtimeFence > 0 ? record.lease.runtimeFence : null
  const result = await host.rewind(structuredCallerFor(ctx), {
    envelope: {
      sessionId: params.sessionId,
      clientOperationId: randomUUID(),
      expectedRuntimeFence: fence,
      payloadFingerprint: structuredAgentSessionPayloadFingerprint({
        method: 'agentSession.rewind',
        sessionId: params.sessionId,
        fields: { itemId, expectedEpoch }
      })
    },
    itemId,
    expectedEpoch
  })
  if (!result.ok) {
    return {
      ok: false,
      reason: result.refusal.code === 'agent_session_operation_invalid' ? 'invalid' : 'unavailable',
      message: result.refusal.message
    }
  }
  return {
    ok: true,
    action: 'rewind',
    value: { itemId, epoch: result.value.epoch }
  }
}
