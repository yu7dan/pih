import type { DaemonAsyncIoHealth } from '../../../shared/terminal/daemon/daemon-async-io-health'
import type { DaemonEndpointIdentity } from '../protocol/daemon-hello-protocol'

export function observeDaemonAsyncIoHealth(
  _identity: DaemonEndpointIdentity,
  _protocolVersion: number,
  _health: DaemonAsyncIoHealth,
  _nowMs: number = Date.now()
): void {}
