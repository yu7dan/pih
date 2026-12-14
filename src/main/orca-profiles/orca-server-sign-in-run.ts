import type {
  OrcaAccountServerStatus,
  OrcaAccountSignInIntent,
  OrcaAccountSignInPrompt
} from '../../shared/orca-account-server-sign-in'
import type { CallerOwnedSignInChannel } from '../runtime/caller-owned-sign-in-contract'
import type { OrcaAccountService } from './orca-account-service'

export type SignInCode = { code: string; state: string; redirectUri: string }
export type SignInResult = { account: OrcaAccountServerStatus }
export type SignInProvider = OrcaAccountSignInIntent | `${OrcaAccountSignInIntent}:approve`
type SignInChannel = CallerOwnedSignInChannel<OrcaAccountSignInPrompt, SignInCode>

export type OrcaServerSignInDeps = {
  account: Pick<
    OrcaAccountService,
    'getAuthStatus' | 'signInWithCode' | 'selectOrg' | 'signOut' | 'refreshAuth'
  > &
    Partial<Pick<OrcaAccountService, 'onSignOutStarted' | 'signInContext'>>
  env?: NodeJS.ProcessEnv
  machineLabel?: () => string
  platform?: NodeJS.Platform
}

export async function runServerSignIn(
  _deps: OrcaServerSignInDeps,
  _provider: SignInProvider,
  _channel: SignInChannel,
  _publish: () => OrcaAccountServerStatus
): Promise<SignInResult> {
  throw new Error('Orca Cloud sign-in is disabled in Pih.')
}

export function intentOf(provider: SignInProvider): OrcaAccountSignInIntent {
  return provider.startsWith('switch-account') ? 'switch-account' : 'sign-in'
}
