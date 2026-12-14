import type { StructuredAgentSessionAcquireInput } from '../../../native-chat/agent-session-wire/providers/structured-agent-session-adapter'
import type { StructuredAgentSessionAtRestCommands } from '../../../native-chat/agent-session-wire/options/structured-agent-session-at-rest-commands'
import type { PiRpcSessionDeps } from '../rpc-session-contracts'
import type { PiRpcResolvedLaunch } from './pi-rpc-resolved-launch'

export type PiRpcSessionAdapterDeps = PiRpcSessionDeps & {
  resolveLaunch: (input: {
    [K in 'identity' | 'spawnToken']: StructuredAgentSessionAcquireInput[K]
  }) => Promise<PiRpcResolvedLaunch>
  readProcessStartTime?: (pid: number) => Promise<number | null>
  managedExtensionsEnabled?: () => boolean
  atRestCommands?: StructuredAgentSessionAtRestCommands
}
