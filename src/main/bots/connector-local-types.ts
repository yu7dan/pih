import type { z } from 'zod'
import type {
  ConnectorBotPostAnswer,
  ConnectorConversation,
  ConnectorTurnFor
} from '../../shared/connectors/connector-cloud-contract'
import type {
  ConnectorActionArgs,
  ConnectorActionResponse,
  ConnectorActionVerb
} from '../../shared/connector-action-contract'
import type {
  BotAccessDecision,
  ConnectorAccessRequest,
  ConnectorAccessRequestList
} from '../../shared/connector-bot-access-contract'
import type {
  ConnectorDiscordDisconnectResponse,
  ConnectorDiscordGuildsResponse,
  ConnectorDiscordInstallResponse,
  ConnectorDiscordJoinGuildResponse,
  ConnectorDiscordPeopleResponse,
  ConnectorDiscordState
} from '../../shared/connector-bot-discord-contract'
import type {
  ConnectorGitHubState,
  ConnectorGitHubUsersResponse
} from '../../shared/connector-bot-github-contract'
import type {
  ConnectorLinearMembersResponse,
  ConnectorLinearState
} from '../../shared/connector-bot-linear-contract'
import {
  BOT_SLACK_DESKTOP_ERRORS,
  type BotSlackResult,
  type ConnectorBotSlackAppResponse,
  type ConnectorBotSlackHandOffResponse,
  type ConnectorBotSlackMembersResponse,
  type ConnectorBotSlackPostAsRequest,
  type ConnectorBotSlackPostAsResponse,
  type ConnectorBotSlackStateResponse
} from '../../shared/connector-bot-slack-contract'
import type { ConnectorCloudStatus } from '../../shared/bots/connector-cloud-status'
import type { JournalSqlConnectorReplies } from '../native-chat/agent-session-journal/connector-replies/journal-sql-connector-replies'
import type { ConversationKey } from '../external-conversations/external-conversation-types'
import type { ExternalConversationLinkStore } from '../external-conversations/external-conversation-links'
import { writeLinkFact } from '../external-conversations/external-conversation-link-writes'

export type ConnectorFailure = {
  ok: false
  status: number | null
  error: string | null
  retryAfterMs: number | null
  sessionRefused?: true
}

export type ConnectorResult<T> = { ok: true; value: T } | ConnectorFailure

export const UNREADABLE_ANSWER: ConnectorFailure = {
  ok: false,
  status: null,
  error: 'unreadable_answer',
  retryAfterMs: null
}

const CLOUD_REMOVED_FAILURE: ConnectorFailure = {
  ok: false,
  status: null,
  error: 'connector_cloud_unavailable',
  retryAfterMs: null
}

export type ConnectorCallOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  signal?: AbortSignal
  timeoutMs?: number
}

export type ConnectorTransport = {
  call<TSchema extends z.ZodType>(
    path: string,
    body: unknown,
    schema: TSchema,
    options?: ConnectorCallOptions
  ): Promise<ConnectorResult<z.infer<TSchema>>>
}

export type InviteWakeEvent = 'opened' | 'closed' | 'shares-changed'

export type InviteWake = {
  readonly up: boolean
  listen(listener: (event: InviteWakeEvent) => void): () => void
  stop(): void
}

export type ConnectorRefRole = 'place' | 'project' | 'subject'

export class ConnectorRefNotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConnectorRefNotFoundError'
  }
}

export type ConnectorRefResolver = (
  botId: string,
  source: string,
  role: ConnectorRefRole,
  value: string
) => Promise<{ ref: string; label?: string; key?: string }>

export type ConnectorReplyBody = {
  replyId: string
  conversation: ConnectorConversation
  turnId: number
  text: string
  turnFor?: ConnectorTurnFor
}

export type ConnectorBotPostBody =
  | { postId: string; ref: string; text: string; turnFor?: ConnectorTurnFor }
  | { postId: string; channelId: string; text: string; turnFor?: ConnectorTurnFor }
  | { postId: string; issue: string; text: string }

export type ConnectorCloud = ConnectorTransport & {
  readonly invites: InviteWake
  status(): ConnectorCloudStatus
  isIdle(): boolean
  origin(): string | null
  knownAccount(): string | null
  signedInAccount(): string | null
  orcaAccountName(): string
  cloudFeatures(): ReadonlySet<string> | null
  takesThreadReplies(): boolean
  refResolver(): ConnectorRefResolver | null
  repliesFilled(): void
  turnEndPending?(conversation: { source: string; externalId: string }, turnId: number): boolean
  reply(
    body: ConnectorReplyBody,
    proceed?: () => boolean
  ): Promise<ConnectorResult<{ notices?: string[] }>> | null
  postAsBot(
    botId: string,
    body: ConnectorBotPostBody
  ): Promise<ConnectorResult<ConnectorBotPostAnswer>> | null
  readShares<TSchema extends z.ZodType>(
    path: string,
    schema: TSchema,
    options?: { timeoutMs?: number }
  ): Promise<ConnectorResult<z.infer<TSchema>>>
  botListFacts(): {
    threadReplies: boolean
    githubEvents2: boolean
    githubWorkflows: boolean
    githubCiFinished: boolean
  }
  withConnection<T>(run: () => Promise<T>, options?: { temporary?: boolean }): Promise<T>
}

export type ConnectorGitHubInstallations = {
  track<T>(account: string | null, read: () => Promise<T>): Promise<T>
}

export type ConnectorReplyJournal = Pick<JournalSqlConnectorReplies, 'read' | 'fillOutcomes'>

export type ConnectorReplyCutJournal = Pick<
  JournalSqlConnectorReplies,
  'read' | 'readOwed' | 'fillOutcomes' | 'cut' | 'recut' | 'holdForRetry' | 'releaseClaim' | 'sent'
>

export type LinkedAccountEntry = {
  source: 'slack' | 'github' | 'linear' | 'discord'
  workspaceId: string
  userId: string
}

export type BotsCloudClient = {
  accessRequests(): Promise<BotSlackResult<ConnectorAccessRequestList>>
  decideAccessRequest(
    requestId: string,
    decision: BotAccessDecision
  ): Promise<BotSlackResult<undefined>>
  redeemAccessRequest(
    token: string,
    botIds: readonly string[]
  ): Promise<BotSlackResult<ConnectorAccessRequest>>
  redeemSlackHandOff(code: string): Promise<BotSlackResult<ConnectorBotSlackAppResponse>>
  saveSlackGrant(refreshToken: string): Promise<BotSlackResult<undefined>>
  forgetSlackGrant(teamId: string): Promise<BotSlackResult<undefined>>
  slackState(
    botId: string,
    teamId?: string
  ): Promise<BotSlackResult<ConnectorBotSlackStateResponse>>
  setUpSlackApp(
    botId: string,
    teamId: string,
    check?: () => ConnectorFailure | undefined
  ): Promise<BotSlackResult<ConnectorBotSlackAppResponse>>
  handOffSlackApp(
    botId: string,
    teamId: string
  ): Promise<BotSlackResult<ConnectorBotSlackHandOffResponse>>
  removeSlackApp(botId: string, teamId?: string): Promise<BotSlackResult<undefined>>
  setSlackPostAs(
    botId: string,
    request: ConnectorBotSlackPostAsRequest
  ): Promise<BotSlackResult<ConnectorBotSlackPostAsResponse>>
  slackMembers(
    botId: string,
    query: string,
    teamId?: string
  ): Promise<BotSlackResult<ConnectorBotSlackMembersResponse>>
  linearState(): Promise<BotSlackResult<ConnectorLinearState>>
  unlinkLinear(workspaceId: string): Promise<BotSlackResult<undefined>>
  linearMembers(
    workspaceId: string,
    query: string
  ): Promise<BotSlackResult<ConnectorLinearMembersResponse>>
  setLinearDefaultBot(
    workspaceId: string,
    botId: string | null
  ): Promise<BotSlackResult<undefined>>
  githubState(): Promise<BotSlackResult<ConnectorGitHubState>>
  githubUsers(query: string): Promise<BotSlackResult<ConnectorGitHubUsersResponse>>
  unlinkGitHub(userId?: string): Promise<BotSlackResult<undefined>>
  setGitHubDefaultBot(botId: string | null, userId?: string): Promise<BotSlackResult<undefined>>
  discordState(): Promise<BotSlackResult<ConnectorDiscordState>>
  startDiscordInstall(): Promise<BotSlackResult<ConnectorDiscordInstallResponse>>
  discordGuilds(): Promise<BotSlackResult<ConnectorDiscordGuildsResponse>>
  joinDiscordGuild(guildId: string): Promise<BotSlackResult<ConnectorDiscordJoinGuildResponse>>
  discordPeople(
    guildId: string,
    query: string
  ): Promise<BotSlackResult<ConnectorDiscordPeopleResponse>>
  setDiscordDefaultBot(
    botId: string | null,
    target: { guildId?: string; userId?: string }
  ): Promise<BotSlackResult<undefined>>
  disconnectDiscordGuild(
    guildId: string
  ): Promise<BotSlackResult<ConnectorDiscordDisconnectResponse>>
  unlinkDiscord(userId?: string): Promise<BotSlackResult<undefined>>
  links: {
    list(): Promise<BotSlackResult<{ links: LinkedAccountEntry[] }>>
    unlink(link: LinkedAccountEntry): Promise<BotSlackResult<undefined>>
  }
}

const SIGNED_OUT_RESULT = {
  ok: false as const,
  error: BOT_SLACK_DESKTOP_ERRORS.signedOut
}

const signedOutAsync = async <T>(): Promise<BotSlackResult<T>> => SIGNED_OUT_RESULT

export function botsCloudClient(_cloud: Pick<ConnectorCloud, 'call'>): BotsCloudClient {
  return {
    accessRequests: signedOutAsync,
    decideAccessRequest: signedOutAsync,
    redeemAccessRequest: signedOutAsync,
    redeemSlackHandOff: signedOutAsync,
    saveSlackGrant: signedOutAsync,
    forgetSlackGrant: signedOutAsync,
    slackState: signedOutAsync,
    setUpSlackApp: signedOutAsync,
    handOffSlackApp: signedOutAsync,
    removeSlackApp: signedOutAsync,
    setSlackPostAs: signedOutAsync,
    slackMembers: signedOutAsync,
    linearState: signedOutAsync,
    unlinkLinear: signedOutAsync,
    linearMembers: signedOutAsync,
    setLinearDefaultBot: signedOutAsync,
    githubState: signedOutAsync,
    githubUsers: signedOutAsync,
    unlinkGitHub: signedOutAsync,
    setGitHubDefaultBot: signedOutAsync,
    discordState: signedOutAsync,
    startDiscordInstall: signedOutAsync,
    discordGuilds: signedOutAsync,
    joinDiscordGuild: signedOutAsync,
    discordPeople: signedOutAsync,
    setDiscordDefaultBot: signedOutAsync,
    disconnectDiscordGuild: signedOutAsync,
    unlinkDiscord: signedOutAsync,
    links: {
      list: signedOutAsync,
      unlink: signedOutAsync
    }
  }
}

export async function withBotsCloudClient<T>(
  cloud: Pick<ConnectorCloud, 'call'> | null,
  run: (client: BotsCloudClient) => Promise<BotSlackResult<T>>
): Promise<BotSlackResult<T>> {
  if (!cloud) {
    return SIGNED_OUT_RESULT
  }
  return run(botsCloudClient(cloud))
}

export function capAnswer(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) {
    return text
  }
  const ellipsis = '…'
  const budget = Math.max(0, maxBytes - Buffer.byteLength(ellipsis, 'utf8'))
  const buf = Buffer.from(text, 'utf8').subarray(0, budget)
  // Avoid splitting a multi-byte UTF-8 sequence.
  let end = buf.length
  while (end > 0 && (buf[end - 1]! & 0xc0) === 0x80) {
    end -= 1
  }
  if (end > 0) {
    const lead = buf[end - 1]!
    const seqLen =
      (lead & 0x80) === 0 ? 1 : (lead & 0xe0) === 0xc0 ? 2 : (lead & 0xf0) === 0xe0 ? 3 : 4
    if (end - 1 + seqLen > buf.length) {
      end -= 1
    }
  }
  return `${buf.subarray(0, end).toString('utf8')}${ellipsis}`
}

export function connectorRetryDelayMs(
  failures: number,
  failure: ConnectorFailure,
  random: () => number = Math.random,
  maxMs = 60_000
): number {
  const base = Math.min(maxMs, 1_000 * 2 ** Math.min(failures, 10))
  const jittered = Math.round(base * (0.75 + random() * 0.5))
  return Math.max(jittered, failure.retryAfterMs ?? 0)
}

export function connectorSessionMatches(expected: string, actual: string | null | undefined): boolean {
  return Boolean(actual) && actual === expected
}

export async function postConnectorAction(
  _cloud: ConnectorTransport,
  _body: {
    botId: string
    verb: ConnectorActionVerb
    ref?: string
    args: ConnectorActionArgs
    conversation?: ConnectorConversation
    turnId?: number
    turnFor?: ConnectorTurnFor
  },
  _signal?: AbortSignal
): Promise<ConnectorResult<ConnectorActionResponse>> {
  return CLOUD_REMOVED_FAILURE
}

export async function postWithRetries(
  _cloud: ConnectorTransport,
  _request: { path: string; body: unknown; schema: z.ZodType },
  _signal: AbortSignal,
  _random: () => number
): Promise<ConnectorResult<unknown>> {
  return CLOUD_REMOVED_FAILURE
}

export function actionGoesToSlack(input: {
  verb: ConnectorActionVerb
  ref?: string
  title?: string
  conversation: ConnectorConversation | null
}): boolean {
  if (input.ref?.startsWith('slack:')) {
    return true
  }
  return !input.ref && !input.title && input.conversation?.source === 'slack'
}

export function slackActionArgs(args: ConnectorActionArgs): ConnectorActionArgs {
  return args
}

export function slackThreadBotUser(externalId: string): string | null {
  const parts = externalId.split(':')
  return parts.length >= 4 && parts[3] ? parts[3] : null
}

const activeMuteSaves = new Map<string, Promise<void>>()

const muteKey = (link: { source: string; externalId: string }) =>
  `${link.source}\0${link.externalId}`

export class ThreadMuteUnconfirmedError extends Error {
  constructor(message = 'thread mute could not be confirmed') {
    super(message)
    this.name = 'ThreadMuteUnconfirmedError'
  }
}

export function threadMuteSaving(link: {
  source: string
  externalId: string
}): Promise<void> | undefined {
  return activeMuteSaves.get(muteKey(link))
}

export function reserveThreadMuteSave(link: { source: string; externalId: string }): () => void {
  const key = muteKey(link)
  let release = () => {}
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  activeMuteSaves.set(key, pending)
  return () => {
    if (activeMuteSaves.get(key) === pending) {
      activeMuteSaves.delete(key)
    }
    release()
  }
}

export function threadMuteSaves(
  store: ExternalConversationLinkStore & {
    flushPendingOrThrowAsync?: (options: { drainToStableGeneration: boolean }) => Promise<void>
  }
): (link: ConversationKey, muted: boolean, leaveLine?: number) => Promise<void> {
  return async (link, muted, leaveLine) => {
    writeLinkFact(store, link, { muted: muted ? true : undefined, leaveLine })
    if (store.flushPendingOrThrowAsync) {
      try {
        await store.flushPendingOrThrowAsync({ drainToStableGeneration: false })
      } catch {
        throw new ThreadMuteUnconfirmedError()
      }
    }
  }
}
