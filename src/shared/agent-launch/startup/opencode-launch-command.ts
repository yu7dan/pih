import type { TuiAgent } from '../catalog/tui-agent'

export class OpenCodeCopyServerRouteError extends Error {
  constructor() {
    super('OpenCode is not supported in Pih.')
  }
}

export function assertOpenCodeCopyUsesLocalStore(
  _args: readonly string[],
  _prefixArgs: readonly string[] = []
): void {}

export function isOpenCode2LaunchCommand(_launchCommand: string | undefined): boolean {
  return false
}

export function selectOpenCodeHookAgent(
  _launchAgent: TuiAgent | undefined,
  _launchCommand: string | undefined,
  _isEnabled: (agent: 'opencode' | 'opencode2') => boolean,
  _isOnPath: (agent: 'opencode' | 'opencode2') => boolean
): 'opencode' | 'opencode2' | null {
  return null
}
