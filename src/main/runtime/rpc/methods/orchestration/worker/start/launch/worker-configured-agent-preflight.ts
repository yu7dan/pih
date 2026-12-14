import type { OrcaRuntimeService } from '../../../../../../orca-runtime'
import { isTuiAgent } from '../../../../../../../../shared/agent-launch/catalog/tui-agent-config'
import { OrchestrationError } from '../../../../../../orchestration/orchestration-error'
import { prepareFederationAttachmentWorkerStart } from './worker-start-validation'

type WorkerAgentTarget = { repo?: string; worktree?: string }

export async function resolveWorkerConfiguredAgentParams<T extends { agent?: string }>(
  runtime: OrcaRuntimeService,
  params: T,
  resolveTarget: () => Promise<WorkerAgentTarget>
): Promise<T> {
  if (!params.agent || isTuiAgent(params.agent)) {
    return params
  }
  let agent: string | undefined
  try {
    const target = await resolveTarget()
    agent = await runtime.resolveOrchestrationAgentLauncherForTarget(params.agent, target)
  } catch (error) {
    // A removed agent id is refused as an agent even when its workspace selector cannot resolve.
    if (isUnresolvedWorkspaceError(error) && !syncConfiguredLauncher(runtime, params.agent)) {
      throw unknownWorkerAgent(params.agent)
    }
    throw error
  }
  if (!agent) {
    throw unknownWorkerAgent(params.agent)
  }
  return { ...params, agent }
}

export async function prepareFederationConfiguredWorkerStart(
  args: Parameters<typeof prepareFederationAttachmentWorkerStart>[0]
) {
  const params = await resolveWorkerConfiguredAgentParams(args.runtime, args.params, async () =>
    args.createsWorktree ? { repo: args.params.repo } : { worktree: args.params.worktree }
  )
  return prepareFederationAttachmentWorkerStart({ ...args, params })
}

function unknownWorkerAgent(selector: string): OrchestrationError {
  return new OrchestrationError(
    'agent_unconfigured',
    `Unknown agent ${selector}. Use --agent with one of: pi.`
  )
}

function isUnresolvedWorkspaceError(error: unknown): boolean {
  return error instanceof Error && error.message === 'selector_not_found'
}

function syncConfiguredLauncher(runtime: OrcaRuntimeService, selector: string): string | undefined {
  try {
    return runtime.resolveOrchestrationAgentLauncher?.(selector)
  } catch {
    return undefined
  }
}
