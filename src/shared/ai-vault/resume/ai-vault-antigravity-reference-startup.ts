import type { AgentStartupShell } from '../../agent-launch/startup/tui-agent-startup-shell'
import type { AiVaultResumeLaunchSettings, AiVaultResumeStartup } from './ai-vault-resume-startup'

export function buildAntigravityReferenceStartup(_args: {
  session: { sessionId: string; filePath?: string }
  cwd: string | null
  platform: NodeJS.Platform
  shell?: AgentStartupShell
  commandOverride?: string | null
  settings?: AiVaultResumeLaunchSettings | null
}): AiVaultResumeStartup | null {
  return null
}
