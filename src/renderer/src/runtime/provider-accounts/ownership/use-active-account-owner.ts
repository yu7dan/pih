import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { accountOwnerFor, type AccountOwner } from './wsl-host-account-owner'

export function useActiveAccountOwner(_target?: RuntimeClientTarget): AccountOwner {
  return accountOwnerFor({ kind: 'local' }, null)
}
