import { defineMethod } from '../../../core'
import {
  AbortShellParams,
  RunShellParams,
  ShellStatusParams
} from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-params'
import {
  ensureStructuredHostInstalled,
  requireStructuredCapability,
  requireStructuredSessionHost as requireSessionHost
} from '../creation/structured-agent-session-gate'

export const STRUCTURED_AGENT_SESSION_SHELL_METHODS = [
  defineMethod({
    name: 'agentSession.runShell',
    permission: 'workspace',
    share: 'not-shared',
    params: RunShellParams,
    handler: async (params, ctx) => {
      requireStructuredCapability(ctx)
      await ensureStructuredHostInstalled(ctx)
      return requireSessionHost(ctx, params.sessionId).mutations.runShell(
        params.sessionId,
        params.command,
        ctx.signal
      )
    }
  }),
  defineMethod({
    name: 'agentSession.abortShell',
    permission: 'workspace',
    share: 'not-shared',
    params: AbortShellParams,
    handler: async (params, ctx) => {
      requireStructuredCapability(ctx)
      await ensureStructuredHostInstalled(ctx)
      await requireSessionHost(ctx, params.sessionId).mutations.abortShell(params.sessionId)
    }
  }),
  defineMethod({
    name: 'agentSession.shellStatus',
    permission: 'workspace',
    share: 'not-shared',
    params: ShellStatusParams,
    handler: async (params, ctx) => {
      requireStructuredCapability(ctx)
      await ensureStructuredHostInstalled(ctx)
      return requireSessionHost(ctx, params.sessionId).mutations.shellStatus(params.sessionId)
    }
  })
]
