import { defineMethod } from '../../core'
import { PrepareCodexForWslPaneParams } from '../../../../../shared/rpc-contract/accounts/agent-hooks-params'

export const AGENT_HOOK_METHODS = [
  defineMethod({
    name: 'agentHooks.prepareCodexForWslPane',
    permission: 'workspace',
    share: 'not-shared',
    params: PrepareCodexForWslPaneParams,
    handler: async (): Promise<null> => null
  })
]
