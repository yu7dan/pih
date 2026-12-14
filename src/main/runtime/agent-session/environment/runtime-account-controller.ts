import type {
  ClaudeAccountSelectResult,
  ClaudeAccountSignIn,
  ClaudeRateLimitAccountsState,
  ClaudeSignInRequest,
  CodexRateLimitAccountsState,
  ManagedDataAccountProvider,
  ManagedDataAccountsState
} from '../../../../shared/agent-accounts/managed-account-types'
import type {
  HostAccountSignInChannel,
  HostAccountSignInProvider,
  HostAccountSignInStatus
} from '../../../../shared/agent-accounts/host-account-sign-in-types'
import type { RateLimitService } from '../../../rate-limits/service/rate-limit-service'
import type { RateLimitState } from '../../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { CommitMessageAgentEnvironmentResolvers } from '../../../text-generation/execution/commit-message-agent-environment'
import type { HostAccountLaunchEnv } from '../../../../shared/agent-launch/startup/host-account-launch-env'
import type { HostClaudeProfileRefresh } from './host-claude-profile-refresh'
import { HostAccountLaunchEnvState } from './host-account-launch-env-state'
import type { AccountUsageUpdate } from '../../../../shared/agent-usage/rate-limits/rate-limit-usage-updates'
import { createEmptyRateLimitState } from '../../../../shared/agent-usage/rate-limits/rate-limit-state-factory'

export type RuntimeAccountServices = {
  rateLimits: RateLimitService
}

export type AccountsSnapshot = {
  opencode?: ManagedDataAccountsState
  devin?: ManagedDataAccountsState
  claude: ClaudeRateLimitAccountsState
  codex: CodexRateLimitAccountsState
  rateLimits: RateLimitState
}

export type RuntimeAccountsStreamSnapshot = {
  snapshot: AccountsSnapshot
  generations: readonly [number, number]
  usageRevision: number
}

const emptyClaudeAccounts = (): ClaudeRateLimitAccountsState => ({
  accounts: [],
  activeAccountId: null
})
const emptyCodexAccounts = (): CodexRateLimitAccountsState => ({
  accounts: [],
  activeAccountId: null
})
const emptyDataAccounts = (): ManagedDataAccountsState => ({ accounts: [], activeAccountId: null })

// Pih supports Pi only: provider-account management has been stripped, so every account surface
// reports an empty roster while host launch env pushes still reach Pi launches.
export class RuntimeAccountController {
  private services: RuntimeAccountServices | null = null
  private commitMessageAgentEnvironment: CommitMessageAgentEnvironmentResolvers | null = null
  private readonly hostAccounts = new HostAccountLaunchEnvState(() => this.services !== null)

  constructor(
    private readonly onClaudeAccountSelected: (change: unknown) => Promise<unknown> = async () =>
      undefined
  ) {}

  setServices(services: RuntimeAccountServices): void {
    this.services = services
  }

  setCommitMessageAgentEnvironment(resolvers: CommitMessageAgentEnvironmentResolvers): void {
    this.commitMessageAgentEnvironment = resolvers
  }

  getCommitMessageAgentEnvironment(): CommitMessageAgentEnvironmentResolvers | undefined {
    return this.commitMessageAgentEnvironment ?? this.hostAccounts.commitMessageAgentEnvironment()
  }

  setHostLaunchEnv(launchEnv: HostAccountLaunchEnv): void {
    this.hostAccounts.setHostLaunchEnv(launchEnv)
  }

  restoreHostLaunchEnv(
    saved: HostAccountLaunchEnv | null,
    persist: (launchEnv: HostAccountLaunchEnv) => void,
    options: { expectDesktopPush?: boolean; refreshClaudeProfile?: HostClaudeProfileRefresh } = {}
  ): void {
    this.hostAccounts.restoreHostLaunchEnv(saved, persist, options)
  }

  prepareHostAgentLaunch(agent: string | null | undefined): Promise<void> {
    return this.hostAccounts.prepareHostAgentLaunch(agent)
  }

  hostLaunchEnvFor(agent: string | null | undefined): Readonly<Record<string, string>> {
    return this.hostAccounts.hostLaunchEnvFor(agent)
  }

  usageRateLimits(): RateLimitService | null {
    return this.services?.rateLimits ?? null
  }

  requireUsageRateLimits(): RateLimitService {
    if (!this.services) {
      throw new Error('Account services are not configured on this runtime')
    }
    return this.services.rateLimits
  }

  getClaudeConfigDirectory(_target: unknown): string | null {
    return null
  }

  getClaudeAccountsSnapshot(): ClaudeRateLimitAccountsState {
    return emptyClaudeAccounts()
  }

  async getSnapshot(): Promise<AccountsSnapshot> {
    return {
      ...this.dataAccountsSnapshot(),
      claude: emptyClaudeAccounts(),
      codex: emptyCodexAccounts(),
      rateLimits: createEmptyRateLimitState()
    }
  }

  async getStreamSnapshot(): Promise<RuntimeAccountsStreamSnapshot> {
    return {
      snapshot: await this.getSnapshot(),
      generations: [0, 0],
      usageRevision: 0
    }
  }

  dataAccountsSnapshot(): Pick<AccountsSnapshot, 'opencode' | 'devin'> {
    return {}
  }

  async addDataFromHome(
    _provider: ManagedDataAccountProvider,
    _sourceDataHome: string,
    _label: string
  ): Promise<ManagedDataAccountsState> {
    return emptyDataAccounts()
  }

  async selectData(
    _provider: ManagedDataAccountProvider,
    _accountId: string | null
  ): Promise<ManagedDataAccountsState> {
    return emptyDataAccounts()
  }

  async removeData(
    _provider: ManagedDataAccountProvider,
    _accountId: string
  ): Promise<ManagedDataAccountsState> {
    return emptyDataAccounts()
  }

  async refreshForMobile(_displayedAccounts?: readonly unknown[]): Promise<void> {}

  async refreshForMobileSubscriber(): Promise<void> {}

  async selectClaude(
    _accountId: string | null,
    _options: {
      movesRunningSessions?: true
      runningSessions?: 'ask' | 'restart' | 'keep'
      answersAsk?: true
      answersAskId?: string
    } = {}
  ): Promise<ClaudeAccountSelectResult> {
    void this.onClaudeAccountSelected
    return emptyClaudeAccounts()
  }

  async selectCodex(_accountId: string | null): Promise<CodexRateLimitAccountsState> {
    return emptyCodexAccounts()
  }

  hostAccountSelection(_provider: 'claude' | 'codex'): undefined {
    return undefined
  }

  async selectCodexForTarget(
    _accountId: string | null,
    _target: unknown
  ): Promise<CodexRateLimitAccountsState> {
    return emptyCodexAccounts()
  }

  async consumeCodexResetCredit(
    _idempotencyKey: string,
    _expectedScope: unknown
  ): Promise<{ outcome: unknown; scope: unknown; snapshot: AccountsSnapshot }> {
    return { outcome: null, scope: null, snapshot: await this.getSnapshot() }
  }

  async removeClaude(_accountId: string): Promise<ClaudeRateLimitAccountsState> {
    return emptyClaudeAccounts()
  }

  async beginClaudeSignIn(_request: ClaudeSignInRequest): Promise<ClaudeAccountSignIn> {
    return { accountId: '', configDir: '' }
  }

  async finishClaudeSignIn(
    _signIn: Omit<ClaudeAccountSignIn, 'configDir'>
  ): Promise<ClaudeRateLimitAccountsState> {
    return emptyClaudeAccounts()
  }

  async cancelClaudeSignIn(_signIn: Omit<ClaudeAccountSignIn, 'configDir'>): Promise<void> {}

  async runHostSignIn(
    provider: HostAccountSignInProvider,
    _channel: HostAccountSignInChannel,
    _accountId?: string
  ): Promise<Pick<HostAccountSignInStatus, 'claude' | 'codex'>> {
    return provider === 'claude'
      ? { claude: emptyClaudeAccounts() }
      : { codex: emptyCodexAccounts() }
  }

  async removeCodex(_accountId: string): Promise<CodexRateLimitAccountsState> {
    return emptyCodexAccounts()
  }

  async renameAccount(
    _provider: string,
    _id: string,
    _name: string | null
  ): Promise<unknown> {
    return undefined
  }

  async addCodexFromHome(_sourceHome: string, _target?: unknown): Promise<CodexRateLimitAccountsState> {
    return emptyCodexAccounts()
  }

  onChanged(
    _listener: (snapshot: RuntimeAccountsStreamSnapshot) => void,
    _onUsage?: (
      updates: AccountUsageUpdate[],
      legacy: AccountUsageUpdate[],
      revision: number
    ) => void
  ): () => void {
    return () => {}
  }
}
