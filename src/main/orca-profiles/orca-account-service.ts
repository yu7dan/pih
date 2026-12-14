import type {
  AccountDeletionPreviewResult,
  AccountDeletionStartResult
} from '../../shared/orca-profiles/account-deletion'
import type {
  ConnectCurrentOrcaProfileResult,
  CreateCloudLinkedOrcaProfileArgs,
  CreateCloudLinkedOrcaProfileResult,
  OrcaProfileAuthStatus,
  RefreshCurrentOrcaProfileAuthResult,
  SelectOrcaProfileOrgResult,
  SignOutCurrentOrcaProfileResult
} from '../../shared/orca-profiles/orca-profiles'
import type {
  OrcaCloudConsoleOpenResult,
  OrcaCloudConsoleSection
} from '../../shared/orca-cloud-console'
import { getOrcaProfileListState } from './profile-index-store'
import { getProfileUserDataPath } from './profile-storage-paths'

export type OrcaAccountLifecycleHooks = {
  onAuthMutation?: () => void
  onSignedIn?: () => void
  onBeforeSignOut?: () => void
  onAfterSignOut?: () => void
}

export type OrcaAccountServicePorts = {
  openBrowser: (url: string) => Promise<void>
  userDataPath?: () => string
  hooks?: OrcaAccountLifecycleHooks
  accountBoundLinks?: AccountBoundLinks
}

export type AccountBoundLinks = {
  profileId: () => string | null
  refusal: (nextUserId: string, profileUserId: string | null) => string | null
  holders?: (profileUserId: string | null) => { ownerUserIds: string[]; botNames: string[] }
}

/** Local-only account service; Orca Cloud authentication is disabled in Pih. */
export class OrcaAccountService {
  private readonly userDataPath: () => string
  private readonly hooks: OrcaAccountLifecycleHooks
  private readonly accountBoundLinks: AccountBoundLinks | undefined
  private readonly signOutListeners = new Set<() => void>()

  constructor(ports: OrcaAccountServicePorts) {
    this.userDataPath = ports.userDataPath ?? getProfileUserDataPath
    this.hooks = ports.hooks ?? {}
    this.accountBoundLinks = ports.accountBoundLinks
  }

  getAuthStatus(): OrcaProfileAuthStatus {
    const { activeProfileId } = getOrcaProfileListState(this.userDataPath())
    return {
      activeProfileId,
      configured: false,
      state: 'unconfigured',
      persistence: 'none'
    }
  }

  signInContext(): {
    previous: { userId: string; email: string } | null
    links: { ownerUserIds: string[]; botNames: string[] } | null
  } {
    const links = this.accountBoundLinks?.holders?.(null) ?? null
    return { previous: null, links: links && links.ownerUserIds.length > 0 ? links : null }
  }

  async connect(): Promise<ConnectCurrentOrcaProfileResult> {
    return { status: 'unconfigured', auth: this.getAuthStatus() }
  }

  async signInWithCode(
    _config: unknown,
    _code: unknown,
    _guards?: unknown
  ): Promise<ConnectCurrentOrcaProfileResult> {
    return { status: 'unconfigured', auth: this.getAuthStatus() }
  }

  async createCloudLinked(
    _args: CreateCloudLinkedOrcaProfileArgs,
    _onCreated?: (profileId: string) => void
  ): Promise<CreateCloudLinkedOrcaProfileResult> {
    return { status: 'unconfigured', auth: this.getAuthStatus() }
  }

  async openConsole(_section: OrcaCloudConsoleSection): Promise<OrcaCloudConsoleOpenResult> {
    return { status: 'failed', error: 'Orca Cloud is disabled in Pih.' }
  }

  async accountDeletionPreview(): Promise<AccountDeletionPreviewResult> {
    return { status: 'unconfigured' }
  }

  async accountDeletionStart(
    _email: string,
    _expectedUserId: string
  ): Promise<AccountDeletionStartResult> {
    return { status: 'failed', error: 'Orca Cloud is disabled in Pih.' }
  }

  async refreshAuth(_options?: {
    notifyUnchanged?: boolean
  }): Promise<RefreshCurrentOrcaProfileAuthResult> {
    return { status: 'unconfigured', auth: this.getAuthStatus() }
  }

  async selectOrg(_orgId: string): Promise<SelectOrcaProfileOrgResult> {
    return { status: 'unconfigured', auth: this.getAuthStatus() }
  }

  onSignOutStarted(listener: () => void): () => void {
    this.signOutListeners.add(listener)
    return () => {
      this.signOutListeners.delete(listener)
    }
  }

  async signOut(): Promise<SignOutCurrentOrcaProfileResult> {
    for (const listener of this.signOutListeners) {
      listener()
    }
    this.hooks.onBeforeSignOut?.()
    try {
      const listState = getOrcaProfileListState(this.userDataPath())
      return {
        status: 'signed-out',
        auth: this.getAuthStatus(),
        activeProfileId: listState.activeProfileId,
        profiles: listState.profiles
      }
    } finally {
      this.hooks.onAfterSignOut?.()
    }
  }
}
