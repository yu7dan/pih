import type { StructuredAgentSessionStartupLimits } from '../../../native-chat/agent-session-wire/startup/structured-agent-session-startup-attempt-contract'
import type { PiRpcSessionDeps } from '../../../pi/rpc/rpc-session'
import type { PiRpcSessionAdapterDeps } from '../../../pi/rpc/rpc-session-adapter'

/** Provider transports are overridden only to drive the runtime against scripted children. */
export type StructuredAgentSessionTransportOverrides = {
  openPiConnection?: PiRpcSessionDeps['openConnection']
  /** Scripted Pi children resolve their launch here, so no test reaches a real Pi binary. */
  resolvePiLaunch?: PiRpcSessionAdapterDeps['resolveLaunch']
  /** Scripted app-servers carry fake pids the real start-time read cannot answer for. */
  readProcessStartTime?: (pid: number) => Promise<number | null>
  /** The shipped startup limits unless a test shortens them. */
  startupLimits?: Partial<StructuredAgentSessionStartupLimits>
}
