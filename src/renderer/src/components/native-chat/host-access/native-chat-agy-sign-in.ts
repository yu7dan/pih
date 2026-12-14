import type { AgentSessionAccountKind } from '../../../../../shared/agent-session/failures/agent-session-availability'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { NativeChatSignIn } from './native-chat-host-setup'

/** Antigravity sign-in is stripped; Pi chats sign in through their own agent configuration. */
export function useNativeChatAgySignIn(
  _agent: string,
  _account: AgentSessionAccountKind | undefined,
  _target: RuntimeClientTarget,
  _failure?: unknown,
  _failureRows = 0
): NativeChatSignIn | null {
  return null
}
