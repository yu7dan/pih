// The user's own agent CLI on this host, as a new chat finds it; never Orca's copy.

import { readFile, realpath } from 'node:fs/promises'
import { isAbsolute, join, win32 } from 'node:path'
import { parseWindowsCmdShim } from '@orca/process-host/windows-cmd-shim-resolution'
import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import type { AgentCliUpdateAgent } from '../../shared/agent-launch/installation/agent-cli-update'
import { hasExplicitTuiLaunchCommand } from '../../shared/agent-launch/startup/tui-agent-launch-command-override'
import { resolveCliCommandAsync } from '../../shared/shell/command-resolution/node-cli-command-async-resolution'
import { isPathInsideOrEqual } from '../../shared/file-access/cross-platform-path'
import {
  resolveHostStructuredAgentLaunchEnvironment,
  type LaunchEnvironmentSettings
} from '../runtime/agent-session/launch/structured-agent-launch-support'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'

export type AgentCliUpdateSettings = LaunchEnvironmentSettings &
  Partial<Pick<GlobalSettings, 'agentCmdOverrides' | 'disabledTuiAgents' | 'checkAgentCliUpdates'>>

export type OwnAgentCli = {
  program: string
  realPath: string
  env: Record<string, string>
  command: string
  version: { prefixArgs: readonly string[]; env: Record<string, string> }
}

const WINDOWS_DRIVE_MOUNT = /^\/mnt\/[a-z]\//i

async function installedFile(program: string): Promise<string | null> {
  const realPath = await realpath(program).catch(() => null)
  if (!realPath || !/\.cmd$/i.test(realPath)) {
    return realPath
  }
  const shim = parseWindowsCmdShim(await readFile(realPath, 'utf8').catch(() => ''))
  if (!shim) {
    return realPath
  }
  return win32.resolve(win32.dirname(realPath), shim.kind === 'node' ? shim.script : shim.target)
}

export async function findOwnAgentCli(
  agent: AgentCliUpdateAgent,
  settings: AgentCliUpdateSettings
): Promise<OwnAgentCli | null> {
  if (hasExplicitTuiLaunchCommand(settings, agent)) {
    return null
  }
  const env = await resolveHostStructuredAgentLaunchEnvironment(agent, settings)
  const homePath = env.HOME ?? env.USERPROFILE
  const command = agent
  const pathEnv = env.PATH ?? env.Path ?? ''
  const program = await resolveCliCommandAsync(command, {
    pathEnv: pathEnv || null,
    ...(homePath ? { homePath } : {})
  })
  if (!isAbsolute(program) || WINDOWS_DRIVE_MOUNT.test(program)) {
    return null
  }
  const realPath = await installedFile(program)
  if (
    !realPath ||
    isPathInsideOrEqual(join(getProfileUserDataPath(), 'agent-runtimes'), realPath)
  ) {
    return null
  }
  return {
    program,
    realPath,
    env,
    command,
    version: { prefixArgs: [], env }
  }
}
