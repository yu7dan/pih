import type { AgentSessionExecutionLocation } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import type { AgentSessionAccountHome } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import type { AgentCliMinimumVersionPolicy } from '../../../agent-launch/preflight/agent-cli-minimum-version'
import type { StructuredAgentCliConversations } from '../../../native-chat/conversation-adoption/structured-agent-cli-conversations'
import type {
  StructuredAgentSessionAdapter,
  StructuredAgentSessionLifecycleEvent
} from '../../../native-chat/agent-session-wire/providers/structured-agent-session-adapter'
import type { StructuredAgentCommandSettings } from '../../../native-chat/agent-launch/structured-agent-command-resolution'
import type { StructuredAgentDefinition } from '../../../native-chat/agent-session-wire/providers/structured-agent-definition'
import type { StructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-host'
import type { JournalSqlDatabase } from '../../../native-chat/agent-session-journal/database/journal-sql-database'
import type { AgentModelCatalogDiscovery } from '../../../native-chat/agent-model-catalog/agent-model-catalog-discovery'
import type { AgentSessionRecordStore } from '../records/agent-session-record-store'
import type { createStructuredAgentSessionDispatchFollowUps } from '../lifecycle/structured-agent-session-dispatch-followups'
import type { StructuredAgentSessionRuntimeDeps } from './structured-agent-session-runtime-contract'
import type { createStructuredAgentEnvironmentResolvers } from '../environment/structured-agent-shell-environment'

/** What an agent's adapter is built from: the open store and the runtime around it. */
export type StructuredAgentAdapterContext = {
  deps: StructuredAgentSessionRuntimeDeps
  store: AgentSessionRecordStore
  journalDatabase: JournalSqlDatabase
  environment: ReturnType<typeof createStructuredAgentEnvironmentResolvers>
  /** Hands the host an exit or other lifecycle event the agent observed. */
  deliverLifecycle: (event: StructuredAgentSessionLifecycleEvent) => void
  followUps: ReturnType<typeof createStructuredAgentSessionDispatchFollowUps>
  /** Null until the host is built: the adapters are built first. */
  host: () => StructuredAgentSessionHost | null
}

export type StructuredAgentRuntimeAdapter = StructuredAgentSessionAdapter & {
  closeAll: () => Promise<void>
  /** Resolves once exits the agent observed have been published; absent when it publishes at once. */
  drainObservedExits?: () => Promise<void>
  /** Resolves once background persistence writes launched during close/exit have settled. */
  drainPendingWrites?: () => Promise<void>
}

/** Which account home a chat of an agent pins, asked on the host that runs it. */
export type StructuredAgentAccountHomeRequest = {
  launchEnv: NodeJS.ProcessEnv
  /** Where the chat runs; null for a read with no workspace (the model catalog). */
  location: AgentSessionExecutionLocation | null
  /** A `read` has no side effects. */
  purpose: 'launch' | 'read' | 'identity' | 'catalog'
  /** The launch's workspace directory on this host; a read has none. */
  workspacePath: (() => Promise<string>) | null
  /** The permission mode a new chat starts in, when it names one. */
  permissionMode?: string
}

/** What resolving an account may ask of the runtime around it. */
export type StructuredAgentAccountHomeServices = {
  /** The environment a chat start of `agent` on this host would launch from. */
  hostLaunchEnvironment: (agent: string) => Promise<Record<string, string>>
  /** The Arguments a chat start of `agent` on this host would launch with. */
  launchArgs: (agent: string) => readonly string[]
  /** This host's saved settings, read per launch. */
  hostSettings: () => Readonly<Record<string, unknown>>
  stateDirectory: string
  workspaceTrustSettings: () => unknown
  workspaceTrustRepoDecision: (location: AgentSessionExecutionLocation | null) => unknown
}

/** What a catalog probe is built from: the same runtime resolvers its sessions launch through. */
export type StructuredAgentModelCatalogDeps = Pick<
  StructuredAgentSessionRuntimeDeps,
  | 'stateDirectory'
  | 'resolveWorkspacePath'
  | 'resolveAgentAccountHome'
  | 'resolveLaunchArgs'
  | 'resolveAgentCommandSettings'
  | 'resolveEnvironment'
  | 'resolveShellEnvironmentPolicy'
  | 'resolveAgentLaunchEnv'
>
export type StructuredAgentModelCatalogContext = {
  deps: StructuredAgentModelCatalogDeps
  environment: StructuredAgentAdapterContext['environment']
}

export type StructuredAgentLaunchCheck = {
  /** The binary and env a launch from `env` runs; throws the launch's own pre-spawn refusal. */
  resolveLaunch: (
    env: Record<string, string>,
    commandSettings: StructuredAgentCommandSettings
  ) =>
    | Promise<{ command: string; prefixArgs: string[]; env: Record<string, string> }>
    | { command: string; prefixArgs: string[]; env: Record<string, string> }
  /** The release floors or family selector for this binary; see `agentCliMinimumVersion`. */
  minimumVersions: AgentCliMinimumVersionPolicy
  /** Arguments before `--version`. */
  versionArgs?: readonly string[]
}

export type StructuredAgentChatProgram = {
  /** Resolves the binary a chat start from `env` runs, spawning nothing; throws launch refusals. */
  resolve: StructuredAgentLaunchCheck['resolveLaunch']
  /** Whether Orca can download this program on this host when none is found. */
  installable?: () => boolean
  /** Whether a new chat would run a compatible program the host already has instead. */
  hostAlternative?: (
    env: Record<string, string>,
    settings: Readonly<Record<string, unknown>>
  ) => Promise<boolean>
  /** Whether no release Orca can install runs here, so chats start only on `hostAlternative`. */
  onlyHostAlternative?: () => boolean
}

export type StructuredAgentRuntimeMetadata = StructuredAgentCliConversations & {
  definition: StructuredAgentDefinition
  /** How this agent's models are listed before any session of it runs. */
  modelCatalog: (context: StructuredAgentModelCatalogContext) => AgentModelCatalogDiscovery
  /** Whether this agent's chats can run at `location`; answered without building the host. */
  supportsLocation: (location: AgentSessionExecutionLocation) => boolean
  /** How create asks whether the agent installed on this host runs a structured chat. */
  launchCheck?: StructuredAgentLaunchCheck
  /** How the host health snapshot finds this agent's chat program; absent answers unknown. */
  chatProgram?: StructuredAgentChatProgram
  /** The account a chat of this agent pins; see `StructuredAgentAccountHomeRequest`. */
  resolveAccountHome: (
    request: StructuredAgentAccountHomeRequest,
    services: StructuredAgentAccountHomeServices
  ) => Promise<AgentSessionAccountHome>
  /** Whether a start of an existing chat launches under the account `resolveAccountHome` picks now
   *  rather than the one its record pins; absent keeps the record's. */
  launchFollowsSelection?: () => boolean
  /** A chat with no conversation yet follows the selection. */
  followsSelectionBeforeFirstTurn?: true
}

export type StructuredAgentRuntimeRegistration = StructuredAgentRuntimeMetadata & {
  createAdapter: (context: StructuredAgentAdapterContext) => StructuredAgentRuntimeAdapter
}
