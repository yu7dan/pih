import type { AgentStartupPlanInputs } from '../../../../shared/agent-launch/startup/agent-startup-plan-inputs'
import {
  buildAgentDraftLaunchPlan,
  buildAgentStartupPlan,
  type AgentStartupPlan
} from '../../../../shared/agent-launch/startup/tui-agent-startup'
import { planStartupWithPromptCandidate } from '../../../../shared/agent-launch/startup/startup-line-prompt-carry'

type StartupScope = {
  inputs: AgentStartupPlanInputs
  cwd: string
  isWsl?: boolean
  hostIdentity?: string
  signal?: AbortSignal
}

export async function buildExecutionHostAgentStartupPlan(
  options: StartupScope & {
    prompt: string
    promptDelivery?: 'auto-submit' | 'draft'
  }
): Promise<AgentStartupPlan | ReturnType<typeof buildAgentDraftLaunchPlan> | null> {
  return options.promptDelivery === 'draft'
    ? buildAgentDraftLaunchPlan({ ...options.inputs, draft: options.prompt })
    : buildAgentStartupPlan({
        ...options.inputs,
        prompt: options.prompt,
        allowEmptyPromptLaunch: true
      })
}

export async function planExecutionHostStartupWithPromptCandidate(
  options: StartupScope & {
    prompt: string
    host: { shellName?: string; provesAgentInFront: boolean }
  }
): Promise<{ plan: AgentStartupPlan | null; promptCarried: boolean }> {
  return planStartupWithPromptCandidate(options.inputs, options.prompt, options.host)
}
