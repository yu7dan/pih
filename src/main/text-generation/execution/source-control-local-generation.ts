import type { GenerationArgument } from '../../../shared/source-control/ai/generation/generation-argument'
import { wslDistroForCommand } from '../../../shared/file-access/wsl-paths'
import { mergeCommandEnvironment } from '../../../shared/shell/launch/command-environment'
import type { CommitMessagePlan } from '../../../shared/source-control/ai/generation/commit-message-plan'
import { runLocalSourceControlPlan } from './source-control-local-process'
import type {
  InternalTextGenerationResult,
  LocalGenerationTarget,
  SpawnSourceControlAgent,
  TextGenerationOperation
} from '../source-control-text-generation-types'

export function runLocalPlanForAgent(input: {
  agentId: string
  plan: CommitMessagePlan<GenerationArgument>
  target: LocalGenerationTarget
  operation: TextGenerationOperation
  spawnAgent: SpawnSourceControlAgent
  shouldExecute?: () => boolean
  timeoutMs?: number
}): Promise<InternalTextGenerationResult> {
  const wslDistro =
    input.plan.promptFile || input.plan.taskFiles?.length
      ? (wslDistroForCommand(input.target.cwd, input.target.wslDistro) ?? undefined)
      : input.target.wslDistro
  const target = {
    ...input.target,
    wslDistro,
    env: mergeCommandEnvironment(
      input.target.env,
      input.plan.env,
      wslDistro ? 'linux' : process.platform
    )
  }
  if (input.shouldExecute?.() === false) {
    return Promise.resolve({
      success: false,
      error: 'Generation canceled.',
      canceled: true
    })
  }
  const execution = runLocalSourceControlPlan({
    plan: input.plan,
    cwd: input.target.cwd,
    env: wslDistro ? input.target.env : target.env,
    operation: input.operation,
    laneId: input.target.laneId,
    wslDistro,
    spawnAgent: input.spawnAgent,
    timeoutMs: input.timeoutMs
  })
  return input.shouldExecute
    ? execution.result.finally(() => execution.processClosed)
    : execution.result
}
