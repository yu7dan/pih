import { OrcaAccountService } from '../orca-profiles/orca-account-service'
import { botAccountSwitchBlocker } from '../bots/bot-account-switch-blocker'
import { refreshSharedBotHosts } from './cloud-startup/main-process-connector-startup'
import { mainProcessState as state } from './main-process-state'
import { redeclarePairedDesktopAccounts } from '../ipc/runtime-environments/connections/runtime-environment-request-connections'
import { broadcastOrcaProfileAuthStatusChanged } from '../ipc/profiles/orca-profile-auth-status-broadcast'

export function createDesktopOrcaAccountService(
  openBrowser: (url: string) => Promise<void>
): OrcaAccountService {
  const account = new OrcaAccountService({
    openBrowser,
    accountBoundLinks: botAccountSwitchBlocker({
      bots: () => state.core.runtime?.bots ?? null,
      profileId: () => state.activeOrcaProfile?.profile.id ?? null
    }),
    hooks: {
      onAuthMutation: () => {
        state.core.relayHost?.accountChanged()
        refreshSharedBotHosts()
        redeclarePairedDesktopAccounts()
        broadcastOrcaProfileAuthStatusChanged()
      },
      onBeforeSignOut: () => {
        state.core.relayHost?.signOutStarted()
        refreshSharedBotHosts()
      },
      onAfterSignOut: () => {
        refreshSharedBotHosts()
        redeclarePairedDesktopAccounts()
      }
    }
  })
  state.core.stopTeamPolicyRefresh?.()
  state.core.stopTeamPolicyRefresh = null
  return account
}
