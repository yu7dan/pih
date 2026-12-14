// TEMP(wave2-integration): bridge shim for Track 2A non-Pi files — delete during Wave 2 merge
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import type { ManagedDataAccountProvider } from '../../shared/agent-accounts/managed-account-types'
import type { ManagedDataAccountService } from './service'

export function applyManagedDataAccountEnvironment(
  _environment: Record<string, string>,
  _options: { launchAgent?: TuiAgent; launchCommand?: string; isWsl?: boolean }
): void {}

export function managedAccountLaunchEnvironment(
  _service: Pick<ManagedDataAccountService, 'environmentForAccount' | 'launchEnvironment'>,
  _provider: ManagedDataAccountProvider,
  _requestedAccountId: string | undefined
): Record<string, string> {
  return {}
}
