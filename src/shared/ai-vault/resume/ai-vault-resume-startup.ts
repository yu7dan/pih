// Share desktop/mobile saved-conversation startups using host platform, actual shell and launch settings.
import type { AiVaultSession } from '../contracts/ai-vault-types'
import {
  buildAiVaultResumeCommand,
  buildAiVaultResumeShellCommand
} from './ai-vault-resume-command'
import {
  isResumableTuiAgent,
  type AgentProviderSessionMetadata,
  type SleepingAgentLaunchConfig
} from '../../agent-session/lifecycle/agent-session-resume'
import { normalizeAiVaultResumeFilePath } from './ai-vault-resume-path'
import {
  resolveTuiAgentLaunchRawArgs,
  resolveTuiAgentLaunchEnv,
  type AgentLaunchProfileSettings
} from '../../agent-launch/choices/tui-agent-launch-defaults'
import { buildAgentResumeStartupPlan } from '../../agent-launch/startup/tui-agent-resume-startup'
import {
  resolveStartupShell,
  type AgentStartupShell
} from '../../agent-launch/startup/tui-agent-startup-shell'
import type { GlobalSettings } from '../../settings/global-settings-types'
import { managedDataAccountResumeEnv } from '../../agent-launch/environment/managed-data-account-resume'

export type AiVaultResumeCommandSession = Pick<
  AiVaultSession,
  'agent' | 'sessionId' | 'cwd' | 'codexHome'
> &
  Partial<
    Pick<AiVaultSession, 'executionHostId' | 'executionHostPlatform' | 'resumeCommand' | 'filePath'>
  >

export type AiVaultResumeStartup = {
  agent?: AiVaultSession['agent']
  command: string
  cwd?: string
  env?: Record<string, string>
  envToDelete?: string[]
  launchConfig?: SleepingAgentLaunchConfig
  providerSession?: AgentProviderSessionMetadata
}

export type AiVaultResumeLaunchSettings = Partial<Pick<GlobalSettings, 'agentCmdOverrides'>> &
  AgentLaunchProfileSettings

export type AiVaultResumeHostShell = {
  platform: NodeJS.Platform
  agentHostPlatform?: NodeJS.Platform | null
  codexHome: string | null
  liveShell: AgentStartupShell | undefined
}

type AiVaultResumeStartupArgs = {
  session: AiVaultResumeCommandSession
  host: AiVaultResumeHostShell
  settings: AiVaultResumeLaunchSettings | null | undefined
  commandOverride?: string | null
}

export function getAiVaultAgentProviderSession(
  session: Pick<AiVaultSession, 'agent' | 'sessionId'> & { filePath?: string }
): AgentProviderSessionMetadata | null {
  if (!isResumableTuiAgent(session.agent)) {
    return null
  }
  return session.filePath
    ? { key: 'session_id', id: session.sessionId, transcriptPath: session.filePath }
    : null
}

function resumeCommandOverrides(
  args: AiVaultResumeStartupArgs
): NonNullable<GlobalSettings['agentCmdOverrides']> {
  return {
    ...args.settings?.agentCmdOverrides,
    ...(args.commandOverride?.trim() ? { [args.session.agent]: args.commandOverride } : {})
  }
}

export function buildAiVaultLocalResumeStartup(
  args: AiVaultResumeStartupArgs & {
    agentArgs?: string
    embedCwd: boolean
    clearEnvNames?: readonly string[]
  }
): AiVaultResumeStartup {
  const { session, settings, embedCwd, clearEnvNames } = args
  const { platform, codexHome, liveShell } = args.host
  const resumeFilePath = normalizeAiVaultResumeFilePath(session.filePath, platform)
  const localProviderSession = getAiVaultAgentProviderSession({
    ...session,
    filePath: resumeFilePath
  })
  const cwd = embedCwd ? session.cwd : null
  const startupCwd = !embedCwd && session.cwd ? { cwd: session.cwd } : {}
  if (localProviderSession && isResumableTuiAgent(session.agent)) {
    const startupPlan = buildAgentResumeStartupPlan({
      agent: session.agent,
      providerSession: localProviderSession,
      cmdOverrides: resumeCommandOverrides(args),
      platform,
      agentHostPlatform: args.host.agentHostPlatform,
      shell: liveShell,
      agentArgs:
        args.agentArgs ??
        resolveTuiAgentLaunchRawArgs(
          session.agent,
          settings,
          undefined,
          resolveStartupShell(platform, liveShell)
        ),
      agentEnv: {
        ...resolveTuiAgentLaunchEnv(session.agent, settings, platform),
        ...managedDataAccountResumeEnv(session)
      },
      resumeInLaunchCwd: true
    })
    if (startupPlan) {
      return {
        command: buildAiVaultResumeShellCommand({
          resumeCommand: startupPlan.launchCommand,
          cwd,
          platform,
          codexHome,
          shell: liveShell,
          clearEnvNames
        }),
        ...(startupPlan.env ? { env: startupPlan.env } : {}),
        ...startupCwd,
        launchConfig: startupPlan.launchConfig,
        providerSession: localProviderSession
      }
    }
  }

  return {
    command: buildAiVaultResumeCommand({
      agent: session.agent,
      sessionId: session.sessionId,
      resumeFilePath,
      cwd,
      platform,
      commandOverride: args.commandOverride,
      codexHome,
      shell: liveShell,
      clearEnvNames
    }),
    ...startupCwd
  }
}

export function buildAiVaultForkStartup(
  args: AiVaultResumeStartupArgs
): AiVaultResumeStartup | null {
  const { session, settings } = args
  const { platform, codexHome, liveShell } = args.host
  const providerSession = getAiVaultAgentProviderSession({
    ...session,
    filePath: normalizeAiVaultResumeFilePath(session.filePath, platform)
  })
  if (!providerSession || !isResumableTuiAgent(session.agent)) {
    return null
  }
  const plan = buildAgentResumeStartupPlan({
    agent: session.agent,
    providerSession,
    cmdOverrides: resumeCommandOverrides(args),
    platform,
    agentHostPlatform: args.host.agentHostPlatform,
    shell: liveShell,
    agentArgs: resolveTuiAgentLaunchRawArgs(
      session.agent,
      settings,
      undefined,
      resolveStartupShell(platform, liveShell)
    ),
    agentEnv: resolveTuiAgentLaunchEnv(session.agent, settings, platform),
    resumeInLaunchCwd: true,
    fork: true
  })
  if (!plan) {
    return null
  }
  return {
    command: buildAiVaultResumeShellCommand({
      resumeCommand: plan.launchCommand,
      cwd: null,
      platform,
      codexHome,
      shell: liveShell
    }),
    ...(plan.env ? { env: plan.env } : {}),
    ...(session.cwd ? { cwd: session.cwd } : {}),
    launchConfig: plan.launchConfig
  }
}

export function assertAiVaultCopiedSessionStoreAllowed(_args: AiVaultResumeStartupArgs): void {}
