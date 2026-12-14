import type { GenerationArgument } from '../../../shared/source-control/ai/generation/generation-argument'
import type { CommitMessagePlan } from '../../../shared/source-control/ai/generation/commit-message-plan'
import type {
  LocalGenerationTarget,
  LocalProcessExecution,
  SpawnSourceControlAgent,
  TextGenerationOperation
} from '../source-control-text-generation-types'

export function prepareSourceControlReadOnlyPlan(input: {
  agentId: string
  plan: CommitMessagePlan<GenerationArgument>
  target: LocalGenerationTarget
  signal: AbortSignal
  spawnAgent: SpawnSourceControlAgent
  operation?: TextGenerationOperation
}): LocalProcessExecution<CommitMessagePlan<GenerationArgument>> {
  return {
    result: Promise.resolve(input.plan),
    processClosed: Promise.resolve()
  }
}
