// Build history resume lines for the execution platform and actual shell.
import { quoteCmdDoubleQuoted } from '../../shell/launch/shell-argument-quoting'
import { TUI_AGENT_CONFIG } from '../../agent-launch/catalog/tui-agent-config'
import {
  clearEnvCommand,
  commandSeparator,
  isPosixStartupShell,
  quoteStartupArg,
  type AgentStartupShell,
  withoutEnvCommand
} from '../../agent-launch/startup/tui-agent-startup-shell'
import type { AiVaultAgent, AiVaultSession } from '../contracts/ai-vault-types'

export function buildAiVaultResumeCommand(args: {
  agent: AiVaultAgent
  sessionId: string
  cwd: string | null
  platform: NodeJS.Platform
  commandOverride?: string | null
  codexHome?: string | null
  resumeFilePath?: string | null
  shell?: AgentStartupShell
  clearEnvNames?: readonly string[]
}): string {
  const { agent, sessionId, cwd, platform, commandOverride, codexHome, resumeFilePath, shell } =
    args
  const baseCommand = commandOverride?.trim() || TUI_AGENT_CONFIG[agent].detectCmd
  const resumeTarget = resumeFilePath?.trim() || sessionId
  const sessionArg =
    shell === 'cmd'
      ? quoteCmdDoubleQuoted(resumeTarget)
      : shell
        ? quoteStartupArg(resumeTarget, shell)
        : quoteShellArg(resumeTarget, platform)
  const resumeCommand = `${baseCommand} --session ${sessionArg}`

  return buildAiVaultResumeShellCommand({
    resumeCommand,
    cwd,
    platform,
    codexHome,
    shell,
    clearEnvNames: args.clearEnvNames
  })
}

type HomeEnvPin = { name: 'CODEX_HOME'; value: string }

function resolveHomeEnvPin(codexHome: string | null | undefined): HomeEnvPin | null {
  const codex = codexHome?.trim()
  return codex ? { name: 'CODEX_HOME', value: codex } : null
}

export function buildAiVaultResumeShellCommand(args: {
  resumeCommand: string
  cwd: string | null
  platform: NodeJS.Platform
  codexHome?: string | null
  kiroHome?: string | null
  dshHome?: string | null
  clearEnvNames?: readonly string[]
  shell?: AgentStartupShell
}): string {
  const { cwd, platform, codexHome, shell, clearEnvNames } = args
  const homeEnv = resolveHomeEnvPin(codexHome)

  if (shell === 'powershell' || (platform === 'win32' && shell && shell !== 'cmd')) {
    return buildResumeShellCommandForShell({
      resumeCommand: args.resumeCommand,
      cwd,
      homeEnv,
      shell,
      clearEnvNames
    })
  }

  const clearNames = homeEnv
    ? clearEnvNames?.filter((name) => name !== homeEnv.name)
    : clearEnvNames
  const dialect = shell ?? (platform === 'win32' ? 'cmd' : 'posix')
  const clearsOnAgent = clearNames?.length && isPosixStartupShell(dialect)
  const resumeCommand = `${homeEnvPrefix(homeEnv, platform, shell)}${
    clearsOnAgent ? withoutEnvCommand(clearNames, args.resumeCommand, dialect) : args.resumeCommand
  }`
  const clearPrefix =
    clearNames?.length && !clearsOnAgent
      ? `${clearEnvCommand(clearNames, dialect)}${commandSeparator(dialect)}`
      : ''
  if (platform === 'win32' && shell === 'cmd') {
    return `${clearPrefix}${cwd ? `cd /d ${quoteCmdDoubleQuoted(cwd)} && ${resumeCommand}` : resumeCommand}`
  }
  if (!cwd) {
    return `${clearPrefix}${resumeCommand}`
  }
  if (platform === 'win32') {
    const inner = `${clearPrefix}cd /d ${quoteCmdDoubleQuoted(cwd)} && ${resumeCommand}`
    return `cmd /d /s /c ${quoteCmdDoubleQuoted(inner)}`
  }
  return `cd ${quoteResumeArg(cwd, platform, shell)} && ${resumeCommand}`
}

function buildResumeShellCommandForShell(args: {
  resumeCommand: string
  cwd: string | null
  homeEnv: HomeEnvPin | null
  shell: Exclude<AgentStartupShell, 'cmd'>
  clearEnvNames?: readonly string[]
}): string {
  const { cwd, homeEnv, shell, clearEnvNames } = args
  if (isPosixStartupShell(shell)) {
    const envPrefix = homeEnv ? `${homeEnv.name}=${quoteStartupArg(homeEnv.value, shell)} ` : ''
    const clearNames = homeEnv
      ? clearEnvNames?.filter((name) => name !== homeEnv.name)
      : clearEnvNames
    const command = `${envPrefix}${
      clearNames?.length
        ? withoutEnvCommand(clearNames, args.resumeCommand, shell)
        : args.resumeCommand
    }`
    return cwd ? `cd ${quoteStartupArg(cwd, shell)} && ${command}` : command
  }

  const separator = commandSeparator(shell)
  const segments: string[] = []
  if (clearEnvNames?.length) {
    segments.push(clearEnvCommand(clearEnvNames, shell))
  }
  if (cwd) {
    segments.push(`Set-Location -LiteralPath ${quoteStartupArg(cwd, shell)}`)
  }
  if (homeEnv) {
    segments.push(`$env:${homeEnv.name}=${quoteStartupArg(homeEnv.value, shell)}`)
  }
  segments.push(args.resumeCommand)
  return segments.join(separator)
}

export function realHomeCodexResumeEnvDeletion(
  _session: Pick<AiVaultSession, 'agent' | 'codexHome'>
): { envToDelete: string[] } | Record<string, never> {
  return {}
}

function homeEnvPrefix(
  homeEnv: HomeEnvPin | null,
  platform: NodeJS.Platform,
  shell?: AgentStartupShell
): string {
  if (!homeEnv) {
    return ''
  }
  if (platform === 'win32') {
    return `set ${quoteCmdDoubleQuoted(`${homeEnv.name}=${homeEnv.value}`)} && `
  }
  return `${homeEnv.name}=${quoteResumeArg(homeEnv.value, platform, shell)} `
}

function quoteResumeArg(
  value: string,
  platform: NodeJS.Platform,
  shell?: AgentStartupShell
): string {
  return shell ? quoteStartupArg(value, shell) : quoteShellArg(value, platform)
}

function quoteShellArg(value: string, platform: NodeJS.Platform): string {
  return platform === 'win32' ? quoteCmdDoubleQuoted(value) : quoteStartupArg(value, 'posix')
}
