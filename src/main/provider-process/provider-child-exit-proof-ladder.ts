import { PROVIDER_SUPERVISOR_MAX_STOP_MS } from './provider-process-supervisor'
import type {
  ProviderProcessClosePolicy,
  ProviderProcessCloseResult
} from './provider-process-close'

export const GRACEFUL_EXIT_MS = 1_500
export const SUPERVISED_GRACEFUL_EXIT_MS = PROVIDER_SUPERVISOR_MAX_STOP_MS + 500
export const FORCED_EXIT_MS = 1_000

export function providerChildClosePolicy(
  supervised: boolean,
  platform: NodeJS.Platform = process.platform
): ProviderProcessClosePolicy {
  return {
    gracefulExitMs: supervised ? SUPERVISED_GRACEFUL_EXIT_MS : GRACEFUL_EXIT_MS,
    forcedExitMs: FORCED_EXIT_MS,
    signalSupervisorOnClose: true,
    selfExitIsClose: platform === 'win32'
  }
}

export function providerChildCloseProven(result: ProviderProcessCloseResult): boolean {
  return result.root === 'exited' && (result.tree === 'exited' || result.selfExit === true)
}
