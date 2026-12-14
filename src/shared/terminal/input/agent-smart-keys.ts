import type { AgentStatusEntry } from '../../agent-status/contracts/agent-status-types'

export const AGENT_SMART_KEY_STEP_MS = 120

export type AgentSmartKeyAgent = 'pi'

export type AgentSmartKeyState = 'working' | 'permission' | 'question' | 'idle'

export type AgentSmartKeyName =
  | 'stop'
  | 'sendNow'
  | 'background'
  | 'mode'
  | 'yes'
  | 'always'
  | 'no'
  | 'cancel'
  | 'history'
  | 'rewind'
  | 'queue'
  | 'edit'
  | 'answer'
  | 'skip'
  | 'confirm'
  | 'reject'

export type AgentSmartKey = {
  readonly id: string
  readonly name: AgentSmartKeyName | null
  readonly combo: string
  readonly writes: readonly string[]
  readonly primary?: true
}

export type AgentSmartKeySet = {
  readonly agentId: string
  readonly state: AgentSmartKeyState
  readonly keys: readonly AgentSmartKey[]
}

type AgentSmartKeyRow = Pick<
  AgentStatusEntry,
  'state' | 'interrupted' | 'mainAgent' | 'interactivePrompt' | 'toolName'
>

export function agentTurnStopWrite(_agentId: string | null | undefined): string | null {
  return null
}

export function resolveAgentSmartKeys(
  _agentId: string | null | undefined,
  _row: AgentSmartKeyRow | null | undefined
): AgentSmartKeySet | null {
  return null
}

export function sameSmartKeySet(a: AgentSmartKeySet | null, b: AgentSmartKeySet | null): boolean {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.agentId === b.agentId &&
      a.state === b.state &&
      a.keys.length === b.keys.length &&
      a.keys.every((key, index) => key.id === b.keys[index]?.id))
  )
}
