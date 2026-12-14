import type { TuiAgent } from '../agent-launch/catalog/tui-agent'

export type NativeChatTranscriptAgent = 'pi'

/** Agents whose transcripts the native chat view can parse and render. */
export const NATIVE_CHAT_SUPPORTED_AGENT_LIST: readonly TuiAgent[] = ['pi']

export const NATIVE_CHAT_SUPPORTED_AGENTS: ReadonlySet<string> = new Set(
  NATIVE_CHAT_SUPPORTED_AGENT_LIST
)

export function isNativeChatSupportedAgent(agent: string | null | undefined): boolean {
  return agent != null && NATIVE_CHAT_SUPPORTED_AGENTS.has(agent)
}

export function nativeChatRequiresLocalTranscript(_agent: string | null | undefined): boolean {
  return false
}

export function shouldStepNativeChatAskAnswer(_agent: string | null | undefined): boolean {
  return false
}

export function nativeChatAskRequiresTerminal(_agent: string | null | undefined): boolean {
  return false
}

export function nativeChatStopSendsSecondEscape(_agent: string | null | undefined): boolean {
  return false
}

export function resolveNativeChatTranscriptAgent(
  agent: string | null | undefined
): NativeChatTranscriptAgent | null {
  return agent === 'pi' ? 'pi' : null
}

export function nativeChatApprovalAcceptKey(_agent: string | null | undefined): string {
  return '1'
}
