import { defineMethod } from '../../../core'
import {
  StructuredAgentSessionTreeParams,
  type StructuredAgentSessionTreeResult
} from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-tree-params'
import { requireInstalledStructuredHost } from '../creation/structured-agent-session-gate'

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
      const run = host.deps.agents.registration(saved.provider)?.adapter.sessionTree
      return run ? run(params) : { ok: false, reason: 'unsupported' }
    }
  })
]
