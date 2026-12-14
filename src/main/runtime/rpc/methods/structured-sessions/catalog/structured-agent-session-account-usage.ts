import type { AgentSessionAccountUsage } from '../../../../../../shared/agent-session/lifecycle/accounts/agent-session-account-usage'
import { defineMethod } from '../../../core'
import { OptionsParams } from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-params'
import '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-continue-params'
import '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-rename-params'
import '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-queued-edit-params'

export const STRUCTURED_AGENT_SESSION_ACCOUNT_USAGE_METHODS = [
  defineMethod({
    name: 'agentSession.accountUsage',
    permission: 'workspace',
    share: 'not-shared',
    params: OptionsParams,
    handler: async (): Promise<AgentSessionAccountUsage> => ({ status: 'failed' })
  })
]
