// Connectors' Linear, GitHub, Google and Composio pages and their setups, as the list opens them.
import { useEffect, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { botLinearWorkspaces, type BotMember } from '../../../../src/shared/bot-types'
import type { BotUpdateParams } from '../../../../src/shared/rpc-contract/bots-params'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
type MobileComposio = Record<string, any>
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { PhoneBot } from '../host-bots-operations'
import type { BotAccessRequests } from '../use-bot-access-requests'
import { githubOrgsOf } from './connector-entry-rows'
import type { AccountConnectorPage, ConnectorPage } from './connector-pages'
import { MobileBotGitHubPage } from './MobileBotGitHubPage'
import { MobileBotGitHubSetup } from './MobileBotGitHubSetup'
import { MobileBotLinearPage } from './MobileBotLinearPage'
import { MobileBotLinearSetup } from './MobileBotLinearSetup'
import type { useConnectorPeople } from './MobileConnectorAccountParts'
type PhoneGoogle = Record<string, any>
import type { PhoneGitHubView, PhoneLinearView } from './use-phone-connector-account'

export type AccountPagesContext = {
  client: RpcClient | null
  bot: PhoneBot
  accessBot: Parameters<typeof useConnectorPeople>[0]['accessBot']
  hostKey: string
  hostBots: readonly PhoneBot[]
  access: BotAccessRequests | null
  hostName: string
  online: boolean
  banner: ReactNode
  showToast: (message: string, durationMs?: number) => void
  save: (updates: BotUpdateParams['updates']) => Promise<boolean>
  removeMember: (member: BotMember) => void
  onAskInChat?: ((draft: string) => void) | null
  linear: { view: PhoneLinearView; refresh: () => Promise<void> }
  github: { view: PhoneGitHubView; refresh: () => Promise<void> }
  google: PhoneGoogle
  composio: MobileComposio
}

export function MobileBotConnectorAccountPage(
  props: AccountPagesContext & {
    page: AccountConnectorPage
    setPage: Dispatch<SetStateAction<ConnectorPage>>
  }
) {
  const t = useMobileTranslation()
  const { page, setPage, bot } = props
  const list = () => setPage({ kind: 'list' })
  // A setup opens only from the page still showing: Reconnect's unlink may answer after Back.
  const openFromHere = (next: ConnectorPage) =>
    setPage((current) => (current === page ? next : current))
  const github = props.github.view.status === 'ready' ? props.github.view.value : null
  const shown = githubOrgsOf(bot, github)
  const workspace =
    page.kind === 'linear'
      ? botLinearWorkspaces(bot).find((entry) => entry.workspaceId === page.workspaceId)
      : undefined
  // A page whose connector went (removed here or elsewhere) goes back to the list.
  const gone =
    (page.kind === 'linear' && !workspace) ||
    // An org that left (removed, unlinked or unreadable) never turns into GitHub as a whole.
    (page.kind === 'github' &&
      page.installationId !== null &&
      props.github.view.status !== 'loading' &&
      !shown.some((entry) => entry.installationId === page.installationId)) ||
  useEffect(() => {
    if (gone) {
      setPage({ kind: 'list' })
    }
  }, [gone, setPage])
  const scope = {
    client: props.client,
    bot,
    hostName: props.hostName,
    online: props.online,
    banner: props.banner,
    showToast: props.showToast
  }
  const people = {
    accessBot: props.accessBot,
    hostBots: props.hostBots,
    access: props.access,
    save: props.save,
    removeMember: props.removeMember
  }

  switch (page.kind) {
    case 'linear':
      return workspace ? (
        <MobileBotLinearPage
          {...scope}
          {...people}
          workspace={workspace}
          linear={props.linear}
          onBack={list}
          onSetUp={(workspaceId, signIn) =>
            openFromHere({
              kind: 'linear-setup',
              workspaceId,
              from: page,
              ...(signIn ? { signIn: true } : {})
            })
          }
        />
      ) : null
    case 'linear-setup':
      return (
        <MobileBotLinearSetup
          {...scope}
          workspaceId={page.workspaceId}
          signIn={page.signIn === true}
          linear={props.linear}
          save={props.save}
          page={page}
          onClose={() => setPage(page.from)}
          onDone={(workspaceId) => setPage({ kind: 'linear', workspaceId })}
        />
      )
    case 'github':
      return (
        <MobileBotGitHubPage
          {...scope}
          {...people}
          installation={shown.find((entry) => entry.installationId === page.installationId) ?? null}
          github={props.github}
          onBack={list}
          onSetUp={(signIn) =>
            openFromHere({ kind: 'github-setup', from: page, ...(signIn ? { signIn: true } : {}) })
          }
        />
      )
    case 'github-setup':
      return (
        <MobileBotGitHubSetup
          {...scope}
          signIn={page.signIn === true}
          github={props.github}
          save={props.save}
          page={page}
          onClose={() => setPage(page.from)}
          onDone={() =>
            setPage({ kind: 'github', installationId: shown[0]?.installationId ?? null })
          }
        />
      )
    case 'google':
    case 'google-sign-in':
    case 'google-connect':
    case 'composio':
    case 'composio-connect':
    case 'composio-key':
      return null
  }
}
