import type {
  ClaudeManagedAccount,
  CodexManagedAccount
} from '../../../shared/agent-accounts/managed-account-types'

export type AutomaticAccountSwitchSkipReason =
  | 'no-other-account'
  | 'all-cooling-down'
  | 'all-paused'
  | 'not-signed-in'
  | 'could-not-check'
  | 'history-cannot-move'

export type AccountSwitchSettings = Readonly<Record<string, unknown>>
export type ManagedAccountLane = {
  provider: 'claude' | 'codex'
  accounts: (settings: AccountSwitchSettings) => readonly (ClaudeManagedAccount | CodexManagedAccount)[]
  hostId: (settings: AccountSwitchSettings) => string | null
}

export function otherHostAccountsSkipReason(
  _accounts: readonly (ClaudeManagedAccount | CodexManagedAccount)[],
  _activeId: string | null,
  _paused: ReadonlySet<string>
): AutomaticAccountSwitchSkipReason | undefined {
  return undefined
}

export function automaticAccountSwitchReasonText(
  _reason: AutomaticAccountSwitchSkipReason,
  _agent: string
): string {
  return ''
}

export function automaticAccountSwitchOnwardMovedText(_from: string, _to: string): string {
  return ''
}

export function automaticAccountSwitchOnwardStoppedText(_from: string, _agent: string): string {
  return ''
}
