import type { AgentStartupShell } from './tui-agent-startup-shell'
import type { TuiAgent } from '../catalog/tui-agent'

export const OPENCODE_STARTUP_PROMPT_SHA256_ENV = 'ORCA_OPENCODE_STARTUP_PROMPT_SHA256'
export const OPENCODE_STARTUP_PROMPT_NONCE_ENV = 'ORCA_OPENCODE_STARTUP_PROMPT_NONCE'
export const OPENCODE_STARTUP_PROMPT_ENDPOINT_ENV = 'ORCA_OPENCODE_STARTUP_PROMPT_ENDPOINT'
export const OPENCODE_STARTUP_PROMPT_CLAIM_PATH = '/opencode/startup-prompt/claim'
export const OPENCODE_STARTUP_PROMPT_BODY_ENV = 'ORCA_OPENCODE_STARTUP_PROMPT_BODY'
export const OPENCODE_STARTUP_PROMPT_SHELL_ENV = 'ORCA_OPENCODE_STARTUP_PROMPT_SHELL'

export function openCodeStartupPromptEnv(
  _agent: TuiAgent,
  _command: string,
  _shell: AgentStartupShell,
  _prompt: string,
  env: Record<string, string> | null | undefined
): { env?: Record<string, string> } {
  return env ? { env: { ...env } } : {}
}
