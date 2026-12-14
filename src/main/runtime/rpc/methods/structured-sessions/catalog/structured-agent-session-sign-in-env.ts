import {
  isLegacyAgentSessionAccountHome,
  type AgentSessionAccountHome
} from '../../../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import { isAgentSessionHandleProvider } from '../../../../../../shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle'
import type { AgentSessionSignInEnv } from '../../../../../../shared/agent-session/lifecycle/launch/agent-session-setup-commands'
import { isNativeLocalLocation } from '../../../../../../shared/execution-host/execution-host'
import { OptionsParams } from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-core-params'
import { structuredAgentSettingsEnv } from '../../../../agent-session/environment/structured-agent-launch-env'
import { defineMethod } from '../../../core'
import { requireInstalledStructuredHost } from '../creation/structured-agent-session-gate'

/** The account-home variable as `provider`'s chat launch sets it, so a sign-in terminal writes where
 *  the chat reads. */
export function agentSessionSignInAccountEnv(
  _provider: string,
  home: AgentSessionAccountHome,
  _launchEnv: Record<string, string>
): Record<string, string> {
  return isLegacyAgentSessionAccountHome(home) ? { [home.variable]: home.path } : {}
}

export const STRUCTURED_AGENT_SESSION_SIGN_IN_ENV_METHODS = [
  defineMethod({
    name: 'agentSession.signInEnv',
    permission: 'workspace',
    share: 'not-shared',
    params: OptionsParams,
    handler: async ({ sessionId }, ctx): Promise<AgentSessionSignInEnv> => {
      const host = await requireInstalledStructuredHost(ctx, sessionId)
      const saved = host.deps.store.getRecord(sessionId)
      if (
        !saved ||
        isAgentSessionHandleProvider(saved.provider) ||
        !isNativeLocalLocation(saved.location)
      ) {
        return { env: {} }
      }
      const home =
        (await host.deps.launchAccountHome?.(saved).catch(() => null)) ?? saved.accountHome
      const settings = ctx.runtime.requireStore().getSettings()
      return {
        env: agentSessionSignInAccountEnv(
          saved.provider,
          home,
          structuredAgentSettingsEnv(saved.provider, settings)
        )
      }
    }
  })
]
