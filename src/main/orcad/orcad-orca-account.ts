import { botAccountSwitchBlocker } from '../bots/bot-account-switch-blocker'
import { OrcaAccountService } from '../orca-profiles/orca-account-service'
import { installOrcaServerSignIn, OrcaServerSignIn } from '../orca-profiles/orca-server-sign-in'
import type { BotController } from '../bots/bot-controller'
import type { OrcadRelay } from './orcad-relay'
import type { BackendServiceCleanup } from '../backend/service-composition'
import { orcadServedProfileId } from './orcad-served-profile'
import type * as OrcadConnector from './orcad-connector'

/** The daemon's relay host and its local account service. */
export async function installOrcadRelayAndAccount(
  runtime: Parameters<typeof installOrcadOrcaAccount>[0],
  registerCleanup: (cleanup: BackendServiceCleanup) => void
): Promise<OrcadRelay> {
  const { createOrcadRelay } = await import('./orcad-relay')
  const relay = createOrcadRelay(registerCleanup)
  installOrcadOrcaAccount(runtime, relay, registerCleanup)
  return relay
}

/** The daemon's connector host, loaded on first use like its relay. */
export async function installOrcadConnectorHost(
  ...args: Parameters<typeof OrcadConnector.installOrcadConnector>
): Promise<ReturnType<typeof OrcadConnector.installOrcadConnector>> {
  const { installOrcadConnector } = await import('./orcad-connector')
  return installOrcadConnector(...args)
}

export function installOrcadOrcaAccount(
  runtime: {
    bots: Pick<BotController, 'list'>
    serveOrcaProfile: (profileId: string) => void
  },
  relay: Pick<OrcadRelay, 'accountChanged' | 'signOutStarted'>,
  registerCleanup: (cleanup: BackendServiceCleanup) => void,
  profileId = orcadServedProfileId()
): void {
  if (profileId) {
    runtime.serveOrcaProfile(profileId)
  }
  const account = new OrcaAccountService({
    openBrowser: async () => {
      throw new Error('Orca Cloud sign-in is disabled in Pih.')
    },
    accountBoundLinks: botAccountSwitchBlocker({
      bots: () => runtime.bots,
      profileId: () => profileId
    }),
    hooks: {
      onAuthMutation: () => relay.accountChanged(),
      onBeforeSignOut: () => relay.signOutStarted()
    }
  })
  const server = new OrcaServerSignIn({ account })
  installOrcaServerSignIn(server)
  registerCleanup(() => installOrcaServerSignIn(null))
}
