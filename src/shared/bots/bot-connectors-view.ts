// `orca bot connectors`: per service, the tool a bot uses, who it acts as, whether it is signed in on
// this computer, and whether Orca Cloud wakes it there; with the workspaces it is in, as refs.
import { botLinearWorkspaces, botSlackApps, type Bot } from '../bot-types'
import { CONNECTOR_OFFER_NAMES, type ConnectorOfferSource } from './bot-connector-offer'

export type BotConnectorService = {
  source: ConnectorOfferSource
  tool: string
  /** Who what the tool does shows as: the bot's owner, or the bot itself. */
  actsAs: 'owner' | 'bot'
  signedIn: boolean
  connectionUnknown?: true
  /** The one line to tell the owner when it isn't signed in. */
  gap?: string
  /** Connected to Orca Cloud, which wakes the bot there. */
  wakes: boolean
  /** A link the owner opens to approve what the bot's app newly needs. */
  approveUrl?: string
  /** Which accounts and services work, when that is more than signed in or not. */
  detail?: string
}

type RefView = { ref: string; label: string }
export type BotConnectorWorkspace = RefView & { source: string; places?: RefView[] }

export type BotConnectorsView = {
  bot: string
  services: BotConnectorService[]
  workspaces: BotConnectorWorkspace[]
  /** Why the workspaces couldn't be listed, when they couldn't. */
  workspacesNote?: string
}

/** The GitHub line while gh is signed out: on a headless Orca server, by its name (orcaSignInServer). */
export function ghSignedOutGap(server: string | null): string {
  return server
    ? `gh is signed out on ${server}. Ask your owner to run \`gh auth login\` on ${server}.`
    : 'gh is signed out on this computer. Ask your owner to run `gh auth login` here.'
}
export const GH_MISSING = 'Install the GitHub CLI (gh) on this computer, then run `gh auth login`.'
export const GH_UNREAD =
  "Orca couldn't read gh's sign-in on this computer; `gh auth status` shows it."
export const LINEAR_NO_KEY =
  'Connect Linear to your bot, or add a Linear API key in Settings › Integrations.'

export type LocalSignIns = {
  gh?: 'signed-in' | 'signed-out' | 'missing'
  server?: string | null
  cloudFailure?: string
  linear: boolean
}

const SLACK_NO_APP = 'Run `orca bot connectors --offer slack` to show your owner a Connect card.'
const SLACK_NOT_INSTALLED =
  "Your Slack app isn't installed. Ask your owner to finish its setup, or remove it, under Slack on your page in Orca."

/** What Orca Cloud says a bot can act through; Slack is listed once its app is installed. */
export type CloudSource = { source: string; approveUrl?: string }

/**
 * Each service's row, from the bot's links and what this computer is signed in to. `cloud`: Orca
 * Cloud's sources, when it answered; a local app record alone does not confirm an install.
 */
export function botConnectorServices(
  bot: Pick<
    Bot,
    'slack' | 'slackApps' | 'linear' | 'linearWorkspaces' | 'github' | 'google' | 'googleAccounts'
  >,
  local: LocalSignIns,
  cloud?: readonly CloudSource[]
): BotConnectorService[] {
  const hasApp = botSlackApps(bot).length > 0
  const cloudSlack = cloud?.find((entry) => entry.source === 'slack')
  // A created app whose install Slack refused or nobody finished is not connected.
  const slack = cloudSlack !== undefined
  const slackUnknown = hasApp && cloud === undefined
  return [
    {
      source: 'github',
      tool: 'gh',
      actsAs: 'owner',
      signedIn: local.gh === 'signed-in',
      ...(local.gh === 'signed-in'
        ? {}
        : {
            gap:
              local.gh === 'missing'
                ? GH_MISSING
                : local.gh === 'signed-out'
                  ? ghSignedOutGap(local.server ?? null)
                  : GH_UNREAD
          }),
      wakes: bot.github !== null
    },
    {
      source: 'linear',
      tool: 'orca linear',
      actsAs: 'owner',
      signedIn: local.linear,
      ...(local.linear ? {} : { gap: LINEAR_NO_KEY }),
      wakes: botLinearWorkspaces(bot).length > 0
    },
    {
      source: 'slack',
      tool: 'orca slack',
      actsAs: 'bot',
      signedIn: slack,
      ...(slackUnknown ? { connectionUnknown: true as const } : {}),
      ...(slack
        ? {}
        : {
            gap: slackUnknown
              ? (local.cloudFailure ?? 'Try again.')
              : hasApp
                ? SLACK_NOT_INSTALLED
                : SLACK_NO_APP
          }),
      wakes: slack,
      ...(cloudSlack?.approveUrl ? { approveUrl: cloudSlack.approveUrl } : {})
    }
  ]
}

function serviceLines(service: BotConnectorService, botName: string): string[] {
  const name = CONNECTOR_OFFER_NAMES[service.source]
  const as = service.actsAs === 'owner' ? 'as your owner' : `as ${botName}`
  const state = service.connectionUnknown
    ? `Couldn’t check connection. ${service.gap ?? ''}`.trim()
    : service.signedIn
      ? service.actsAs === 'bot'
        ? 'Connected.'
        : 'Signed in.'
      : // GitHub's signed-out line says so itself.
        service.source === 'github' && service.gap !== GH_MISSING
        ? (service.gap ?? '')
        : `${service.actsAs === 'bot' ? 'Not connected.' : 'Not signed in.'} ${service.gap ?? ''}`.trim()
  const wakes =
    service.source === 'slack'
      ? null
      : service.wakes
        ? `  Connected: Orca wakes ${botName} on @mentions and watched events here.`
        : `  Not connected for wakes: \`orca bot connectors --offer ${service.source}\` to be @mentioned or to watch.`
  return [
    `${name}: \`${service.tool}\`, ${as}. ${state}`,
    ...(service.detail ? [`  ${service.detail}`] : []),
    ...(wakes ? [wakes] : []),
    ...(service.approveUrl ? [`  Ask your owner to approve: ${service.approveUrl}`] : [])
  ]
}

export function formatBotConnectors(view: BotConnectorsView): string {
  const places = view.workspaces.flatMap((workspace) => [
    `${workspace.ref}  ${workspace.source}: ${workspace.label}`,
    ...(workspace.places ?? []).map((place) => `  ${place.ref}  ${place.label}`)
  ])
  return [
    ...view.services.flatMap((service) => serviceLines(service, view.bot)),
    '',
    `Where ${view.bot} is (refs for automations):`,
    ...(places.length > 0 ? places : [view.workspacesNote ?? 'Nowhere yet.'])
  ].join('\n')
}
