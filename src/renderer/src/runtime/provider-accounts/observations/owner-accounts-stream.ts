import type { ProviderAccountsSnapshot } from './runtime-provider-accounts-client'

export type OwnerAccountsFailure = string

export type OwnerAccountsRead = {
  snapshot: ProviderAccountsSnapshot
  failure?: OwnerAccountsFailure
}

export function applyOwnerAccountsSnapshot(
  _ownerId: string,
  _snapshot: ProviderAccountsSnapshot,
  _startedOn?: number
): void {}

export function currentOwnerAccountsStream(_ownerId: string): number {
  return 0
}

export function readOwnerAccounts(_ownerId: string): OwnerAccountsRead | null {
  return null
}

export function subscribeOwnerAccounts(_ownerId: string, _listener: () => void): () => void {
  return () => {}
}
