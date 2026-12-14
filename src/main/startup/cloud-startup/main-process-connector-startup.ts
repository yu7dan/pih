import { teamSharingOn } from '../../bots/team-share/team-sharing-switch'
import { ipcMain } from 'electron'
import { SharedBotHostStore } from '../../bots/shared-with-me/shared-bot-host-store'
import { keptSharedHostRegistry } from '../../bots/shared-with-me/shared-bot-host-key'
import { setSharedHosts } from '../../../shared/remote-runtime/pairing/shared-host-keys'
import { registerSharedBotHostsHandlers } from '../../ipc/shared-bot-hosts'
import { registerLazyIpcHandleGroup } from '../../ipc/lazy-ipc-handle-group'
import { getProfileUserDataPath } from '../../orca-profiles/profile-storage-paths'
import { mainProcessState as state } from '../main-process-state'
import type { SharedBotHosts } from '../../bots/shared-with-me/shared-bot-hosts'
import { stopQuitService } from '../quit/quit-service-stop'

let sharedBotHosts: SharedBotHosts | null = null
let cloudExitCommitted = false

export const isMainProcessCloudFenced = (): boolean => cloudExitCommitted

/** Local-only bot host setup; hosted Connector Cloud is disabled in Pih. */
export function installMainProcessConnectorCloud(serve: boolean): void {
  if (isMainProcessCloudFenced() || !state.core.runtime || !state.store) {
    return
  }
  const runtime = state.core.runtime
  const userDataPath = getProfileUserDataPath()
  if (serve) {
    const kept = new SharedBotHostStore(userDataPath)
    const loaded = kept.load()
    setSharedHosts(
      keptSharedHostRegistry(
        kept,
        () => kept.list(),
        () => loaded,
        teamSharingOn
      )
    )
    return
  }
  const store = state.store
  sharedBotHosts = registerSharedBotHostsHandlers({
    userDataPath,
    cloud: () => null,
    isFenced: isMainProcessCloudFenced,
    homes: {
      folderWorkspaceIds: () => store.getFolderWorkspaces().map((home) => home.id),
      deleteFolderWorkspace: (id) =>
        runtime.deleteFolderWorkspace(id, { discardUnsavedDrafts: true })
    },
    phoneSharesChanged: () => runtime.notifySharedBotsChanged()
  })
  ipcMain.removeHandler('slackHandOff:redeem')
  registerLazyIpcHandleGroup(['slackHandOff:redeem'], async (ipc) => {
    const { registerSlackHandOffHandlers } = await import('../../ipc/slack-hand-off')
    registerSlackHandOffHandlers(() => null, ipc)
  })
  const avatarGenerationChannels = [
    'avatarGeneration:capability',
    'avatarGeneration:generate',
    'avatarGeneration:cancel'
  ] as const
  for (const channel of avatarGenerationChannels) {
    ipcMain.removeHandler(channel)
  }
  registerLazyIpcHandleGroup(avatarGenerationChannels, async (ipc) => {
    const { registerAvatarGenerationHandlers } =
      await import('../../avatar-generation/avatar-generation-ipc')
    registerAvatarGenerationHandlers(() => runtime.getCommitMessageAgentEnvironmentResolvers(), ipc)
  })
}

export function refreshSharedBotHosts(): void {
  void sharedBotHosts?.refresh()
}

export function mainProcessConnectorCloud(): null {
  return null
}

export function fenceMainProcessCloudOnQuit(): void {
  if (cloudExitCommitted) {
    return
  }
  cloudExitCommitted = true
  stopQuitService('shared agents', () => sharedBotHosts?.stop())
  stopQuitService('phone relay', () => state.core.relayHost?.stop())
}

export function connectMainProcessConnectorCloud(): void {}
