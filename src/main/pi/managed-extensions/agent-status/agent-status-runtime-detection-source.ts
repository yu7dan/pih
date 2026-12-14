import type { PiAgentKind } from '../../../../shared/agent-launch/catalog/pi-agent-kind'

export function getPiOmpRuntimeDetectionSourceLines(configuredHookPath: string): string[] {
  return [
    `const CONFIGURED_HOOK_PATH = '${configuredHookPath}'`,
    'function isOmpRuntime(): boolean {',
    '  return false',
    '}'
  ]
}

export function getPiAgentStatusRuntimeDetectionSourceLines(kind: PiAgentKind): string[] {
  return [
    ...getPiOmpRuntimeDetectionSourceLines(`/hook/${kind}`),
    '',
    'function resolveHookPath(_ompRuntime: boolean): string {',
    '  return CONFIGURED_HOOK_PATH',
    '}'
  ]
}
