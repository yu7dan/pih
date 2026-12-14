import type { RelayCloudAuthConfig } from '../session-lifecycle/relay-session-broker-contract'
import type { RelayAuthContext } from './relay-auth-identity'

export async function readRelayAuthContext(
  _authConfig: RelayCloudAuthConfig,
  _userDataPath: string,
  _authOrigin?: string
): Promise<RelayAuthContext | null> {
  return null
}
