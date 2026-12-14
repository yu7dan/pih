import type { TuiAgent } from '../catalog/tui-agent'

export const STARTUP_UPDATE_PROMPT_SUPPRESSION_ARGS: Partial<Record<TuiAgent, readonly string[]>> =
  {}

export const STARTUP_UPDATE_PROMPT_SUPPRESSION_ENV: Partial<
  Record<TuiAgent, Readonly<Record<string, string>>>
> = {
  pi: { PI_SKIP_VERSION_CHECK: '1' }
}

export function startupUpdatePromptSuppression(agent: TuiAgent): {
  args: readonly string[]
  env?: Readonly<Record<string, string>>
} {
  return {
    args: STARTUP_UPDATE_PROMPT_SUPPRESSION_ARGS[agent] ?? [],
    env: STARTUP_UPDATE_PROMPT_SUPPRESSION_ENV[agent]
  }
}
