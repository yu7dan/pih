import type { HostServerConnectEvent } from './ssh-host-server-connect-events'
import type { SshHostPlatformFacts } from '../remote-host/ssh-host-platform-memo'
import type { OrcadTunnelTransport } from '../../managed-server/lifecycle/orcad-tunnel-transport-memo'

export function trackSshHostServerMove(
  _outcome: 'started' | 'completed' | 'failed' | 'cancelled',
  _facts: SshHostPlatformFacts | null
): void {
  // Telemetry removed in Pih.
}

export function trackSshHostServerEvent(
  _event: HostServerConnectEvent,
  _facts: SshHostPlatformFacts | null,
  _transport: OrcadTunnelTransport | null = null
): void {
  // Telemetry removed in Pih.
}
