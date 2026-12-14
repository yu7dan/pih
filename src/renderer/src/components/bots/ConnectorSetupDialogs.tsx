import React, { Suspense, useState } from 'react'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { readBotGitHub } from '@/lib/bot-github-state'
import { addGitHubAccess, openGitHubInstall } from '@/lib/bot-github-install-record'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'
import type { BotConnectorId } from './AddConnectorDialog'
import { openGitHubInstallPage } from './github/github-install-page'
import { handOffConnectorSetup } from './connector-setup-handoff'
import { useOwnedDiscordSetup } from './discord/DiscordSetupMount'
import { useOwnedSlackSetup } from './slack/slack-setup-request'
import type { Bot } from '../../../../shared/bot-types'

const BotLinearSetupDialog = lazy(() =>
  import('./linear/BotLinearSetupDialog').then((module) => ({
    default: module.BotLinearSetupDialog
  }))
)

/** Each account connector's own setup, as Add connector opens it; `start` opens one. `workspace`:
 *  the org or workspace asked for, e.g. by a chat card. */
export function useConnectorSetup(bot: Bot): {
  start: (connector: BotConnectorId, options?: { workspace?: string }) => void
  dialogs: React.JSX.Element
} {
  const [setupOpen, setSetupOpen] = useState<BotConnectorId | null>(null)
  const openSlackSetup = useOwnedSlackSetup(bot)
  const openDiscordSetup = useOwnedDiscordSetup(bot)
  const start = (connector: BotConnectorId, options: { workspace?: string } = {}): void => {
    if (handOffConnectorSetup(bot, connector)) {
      return
    }
    const github = readBotGitHub(bot.hostId)
    // Another org: a GitHub sign-in reads what the login picked reaches, and GitHub's install page
    // opens only for an org it can't. A paired web client can't start a sign-in: the page alone.
    if (connector === 'github' && bot.github && github.status === 'ready') {
      const installPage = () => void openGitHubInstallPage(bot, github.github.installUrl)
      if (isPairedWebClientWindow()) {
        installPage()
      } else {
        addGitHubAccess(bot, options.workspace, installPage)
      }
      return
    }
    // Its own always-mounted dialog: minimized to the pill, it outlives this bot's page.
    if (connector === 'github') {
      openGitHubInstall(bot)
      return
    }
    if (connector === 'slack') {
      openSlackSetup()
      return
    }
    if (connector === 'discord') {
      openDiscordSetup()
      return
    }
    setSetupOpen(connector)
  }
  const dialogs = (
    <Suspense fallback={null}>
      {setupOpen === 'linear' ? (
        <BotLinearSetupDialog
          bot={bot}
          open
          onOpenChange={(next) => setSetupOpen(next ? 'linear' : null)}
        />
      ) : null}
    </Suspense>
  )
  return { start, dialogs }
}
