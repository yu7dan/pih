import type { TeamUpdatePolicy } from '../../../updater/releases/updater-release-policy'

export const REMOTE_UPDATE_SERVER_POLICY_BLOCKED_CODE = 'remote_update_server_policy_blocked'

export type HostUpdatePolicyFetch = (input: string, init?: RequestInit) => Promise<Response>

export function hostUpdatePolicy(): TeamUpdatePolicy | 'invalid' | undefined {
  return undefined
}

export function isHostUpdatesDisabledByPolicy(_currentVersion: string): boolean {
  return false
}

export async function assertHostUpdateAllowed(
  _currentVersion: string,
  _version: string | undefined,
  _options?: {
    fetch?: HostUpdatePolicyFetch
    now?: () => number
  }
): Promise<void> {}
