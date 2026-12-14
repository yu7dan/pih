import { type AsyncResolveCommandOptions } from '../../../shared/shell/command-resolution/node-cli-command-async-resolution'
import { resolveCliCommand } from '../../../shared/shell/command-resolution/node-cli-command-resolution'
import {
  resolveGuestNativeProgram,
  resolveGuestNativeProgramAsync
} from './wsl-guest-windows-drive-path'

/** procfs takes no new entries, so nothing ever exists here. */
export const WINDOWS_ONLY_AGENT_CLI_DIR = '/proc/orca-agent-cli-installed-only-on-windows'

export function isWindowsOnlyAgentCommand(command: string): boolean {
  return command.startsWith(`${WINDOWS_ONLY_AGENT_CLI_DIR}/`)
}

/** What sign-in and status surfaces say when the only copy is the Windows one; null otherwise. */
export function windowsOnlyCliMessage(command: string, agent: string): string | null {
  return isWindowsOnlyAgentCommand(command)
    ? `${agent} is installed only on Windows, not in this WSL distro. Install it inside the distro.`
    : null
}

type ResolveCommandOptions = NonNullable<Parameters<typeof resolveCliCommand>[1]>

/**
 * On a WSL-host orcad, a Windows-only copy reads as not installed: a path every spawn (ENOENT) and
 * stat reports missing, never a bare name the spawn's own PATH search would take to the Windows
 * shim. Unchanged wherever there are no Windows drive mounts.
 */
export function resolveGuestNativeAgentCommand(
  name: string,
  options: ResolveCommandOptions = {},
  mounts?: readonly string[]
): string {
  return (
    resolveGuestNativeProgram(name, options, resolveCliCommand, mounts) ??
    `${WINDOWS_ONLY_AGENT_CLI_DIR}/${name}`
  )
}

export async function resolveGuestNativeAgentCommandAsync(
  name: string,
  options: AsyncResolveCommandOptions = {},
  mounts?: readonly string[]
): Promise<string> {
  return (
    (await resolveGuestNativeProgramAsync(name, options, mounts)) ??
    `${WINDOWS_ONLY_AGENT_CLI_DIR}/${name}`
  )
}
