import type { Store } from '../../persistence/loading-store/store'
import type { OrcaRuntimeService } from '../../runtime/orca-runtime'
import type {
  GetSelectedCodexHomePath,
  PrepareClaudeAuth,
  PrepareCodexSessionResume
} from '../../ipc/pty/host-env/types'
import type {
  AiVaultPrepareSessionResumeArgs,
  AiVaultPrepareSessionResumeResult
} from '../../../shared/ai-vault/resume/ai-vault-resume-preparation'
import type { ClaudeStatusLineRateLimits } from '../../../shared/agent-usage/rate-limits/claude-statusline-rate-limits'
import { RateLimitService } from '../../rate-limits/service/rate-limit-service'
import { resolveHostAgentBaseEnvironment } from '../../runtime/agent-session/environment/structured-agent-shell-environment'
import { isWslHostOrcadProcess } from '../../wsl/filesystem/wsl-guest-windows-drive-path'
import type { BackendServiceCleanup } from '../../backend/service-composition'

type StructuredLaunchInput = { launchEnv: NodeJS.ProcessEnv }

type OrcadAccountServices = {
  prepareCodexHome: GetSelectedCodexHomePath
  prepareClaudeAuth: PrepareClaudeAuth
  prepareCodexSessionResume: PrepareCodexSessionResume
  runtimeDeps: {
    prepareCodexStructuredLaunch: (input: StructuredLaunchInput) => Promise<string | null>
    resolveCodexStructuredLaunchHome: (input: StructuredLaunchInput) => string | null
    prepareCodexCatalogProbeHome: (homePath: string) => void | Promise<void>
    prepareAiVaultSessionResume: (
      args: AiVaultPrepareSessionResumeArgs
    ) => Promise<AiVaultPrepareSessionResumeResult>
  }
  listCodexSessionHomes: () => string[]
  attachToRuntime: (
    runtime: Pick<
      OrcaRuntimeService,
      'setAccountServices' | 'setCommitMessageAgentEnvironmentResolvers'
    >
  ) => void
}

export function createOrcadAccountServices(args: {
  store: Store
  setClaudeStatusLineListener: (
    listener: ((event: ClaudeStatusLineRateLimits) => void) | null
  ) => void
  registerCleanup: (cleanup: BackendServiceCleanup) => void
  clientCodexHomes: {
    selectLaunchHome: GetSelectedCodexHomePath
    readLaunchHome: (launchEnv?: NodeJS.ProcessEnv) => string | null
  }
  isWslHost?: () => boolean
}): OrcadAccountServices | null {
  if ((args.isWslHost ?? isWslHostOrcadProcess)()) {
    return null
  }
  const { store } = args
  const rateLimits = new RateLimitService()
  args.registerCleanup(() => {
    rateLimits.stop()
    args.setClaudeStatusLineListener(null)
  })
  const prepareCodexHome: GetSelectedCodexHomePath = async () => null
  const prepareClaudeAuth: PrepareClaudeAuth = async () => null
  return {
    prepareCodexHome,
    prepareClaudeAuth,
    prepareCodexSessionResume: async () => null,
    runtimeDeps: {
      prepareCodexStructuredLaunch: async () => null,
      resolveCodexStructuredLaunchHome: () => null,
      prepareCodexCatalogProbeHome: () => {},
      prepareAiVaultSessionResume: async () => ({
        useRealCodexHome: false
      })
    },
    listCodexSessionHomes: () => [],
    attachToRuntime: (runtime) => {
      runtime.setAccountServices({
        rateLimits
      })
      runtime.setCommitMessageAgentEnvironmentResolvers({
        resolveBaseEnvironment: () => resolveHostAgentBaseEnvironment(store.getSettings())
      })
    }
  }
}
