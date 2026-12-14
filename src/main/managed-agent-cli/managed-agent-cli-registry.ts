// Orca's own copies of agent CLIs, for hosts without the user's own; the user's install always wins.

import type { ManagedAgentCli } from '../node-runtime/managed-runtime-release'

export const MANAGED_AGENT_CLI_IDS = [] as const
export type ManagedAgentCliId = (typeof MANAGED_AGENT_CLI_IDS)[number]

export function isManagedAgentCli(_agent: string): _agent is ManagedAgentCliId {
  return false
}

export function managedAgentCli(_agent: ManagedAgentCliId): ManagedAgentCli {
  throw new Error('No managed agent CLIs are configured')
}

export function rememberManagedAgentRelease(
  _agent: ManagedAgentCliId,
  _folder: string | null
): void {}

const launchReleases = Promise.withResolvers<void>()
let launchReleasesRecorded = false

export function noteLaunchReleasesRecorded(): void {
  launchReleasesRecorded = true
  launchReleases.resolve()
}

export function launchReleasesPending(): Promise<void> | null {
  return launchReleasesRecorded ? null : launchReleases.promise
}

export function managedAgentCommandFor(_agent: string): string | null {
  return null
}

export function installedManagedAgentCommand(_agent: ManagedAgentCliId): string | null {
  return null
}

export function installedManagedAgentVersion(_agent: ManagedAgentCliId): string | null {
  return null
}

export function managedAgentCommand(_agent: ManagedAgentCliId): string | null {
  return null
}

export function onManagedAgentUse(_listener: (agent: ManagedAgentCliId) => void): void {}

export function appendManagedAgentDirsToChildPath(
  env: Record<string, string>,
  _platform: NodeJS.Platform = process.platform
): void {
  delete env.ORCA_MANAGED_AGENT_PATH
}
