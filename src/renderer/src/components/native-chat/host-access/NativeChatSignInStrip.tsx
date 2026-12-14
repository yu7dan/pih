import { translate } from '@/i18n/i18n'
import { type Translate } from '@/i18n/use-translate'
import type { AgentType } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

export type NativeChatSignInStripState = {
  prompt: string
  view: unknown
  agent: AgentType
  host: RuntimeClientTarget
}

/** Provider sign-in strips were stripped with non-Pi provider accounts. */
export function useAntigravityChatSignInStrip(
  _host: RuntimeClientTarget | null,
  _agent: AgentType,
  _sessionActive = false
): NativeChatSignInStripState | null {
  return null
}

export const nativeChatSignInTitle = (agentLabel: string, t: Translate = translate): string =>
  t('components.native-chat.signIn.title', 'Sign in to {{agent}} to start chatting', {
    agent: agentLabel
  })

export function NativeChatSignInStrip(_props: {
  state: NativeChatSignInStripState
  agentLabel: string
}): null {
  return null
}
