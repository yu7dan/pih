import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'

export type NativeChatTelemetryAgent = TuiAgent | (string & {}) | null | undefined
export type NativeChatRuntime = 'local' | 'ssh' | 'wsl' | 'container' | 'unknown'

export function emitNativeChatToggled(_args: {
  from: 'terminal' | 'chat'
  to: 'terminal' | 'chat'
  agent: NativeChatTelemetryAgent
}): void {}

export function emitNativeChatMessageSent(_args: {
  agent: NativeChatTelemetryAgent
  runtime: NativeChatRuntime
}): void {}

export function emitNativeChatPickerItemAccepted(_args: {
  agent: NativeChatTelemetryAgent
  itemKind: 'command' | 'skill'
}): void {}
