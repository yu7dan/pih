// TEMP(wave2-integration): bridge shim for Track 2A non-Pi files (and ai-vault-scan-roots.ts) — delete during Wave 2 merge
import type {
  ManagedDataAccountProvider,
  ManagedDataAccountsState
} from '../../shared/agent-accounts/managed-account-types'

export class ManagedDataAccountService {
  list(_provider: ManagedDataAccountProvider): ManagedDataAccountsState {
    return { accounts: [], activeAccountId: null }
  }

  add(
    _provider: ManagedDataAccountProvider,
    _sourceDataHome: string,
    _label: string
  ): Promise<ManagedDataAccountsState> {
    return Promise.resolve({ accounts: [], activeAccountId: null })
  }

  select(
    _provider: ManagedDataAccountProvider,
    _accountId: string | null
  ): Promise<ManagedDataAccountsState> {
    return Promise.resolve({ accounts: [], activeAccountId: null })
  }

  remove(
    _provider: ManagedDataAccountProvider,
    _accountId: string
  ): Promise<ManagedDataAccountsState> {
    return Promise.resolve({ accounts: [], activeAccountId: null })
  }

  launchEnvironment(_provider: ManagedDataAccountProvider): Record<string, string> {
    return {}
  }

  transcriptEnvironments(_provider: ManagedDataAccountProvider): Record<string, string>[] {
    return []
  }

  captureOriginalEnvironment(
    _environment: Record<string, string>,
    _selected: Record<string, string>
  ): void {}

  restoreOriginalEnvironment(_environment: Record<string, string | undefined>): void {}

  clearInlineAuthBaselines(): void {}

  environmentForAccount(
    _provider: ManagedDataAccountProvider,
    _accountId: string,
    _state?: ManagedDataAccountsState
  ): Record<string, string> {
    return {}
  }

  onChanged(_listener: () => void): () => void {
    return () => {}
  }
}

const instance = new ManagedDataAccountService()

export function getManagedDataAccountService(): ManagedDataAccountService {
  return instance
}
