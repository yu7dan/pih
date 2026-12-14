import { homedir } from 'node:os'
import type { AgentTrustPreset } from './agent-trust-presets'

export type WorkspaceTrustHost = {
  homes: readonly (string | null | undefined)[]
  agentHome: string
  claudeConfig?: () => unknown
  codexConfigFiles?: () => readonly string[]
  guestWorkspacePath?: string
  kimiHome?: string
  agentEnv?: Record<string, string | undefined>
  deadlineMs: number
}

export function launchedAgentHome(
  launchEnv: Record<string, string | undefined> | undefined
): string {
  return (process.platform === 'win32' ? launchEnv?.USERPROFILE : launchEnv?.HOME) || homedir()
}

export const AGENT_TRUST_INHERITS_FROM_A_HOME: Partial<Record<AgentTrustPreset, boolean>> = {}

export const AGENT_TRUST_KEYED_BY_START_FOLDER: Partial<Record<AgentTrustPreset, boolean>> = {}

export async function applyWorkspaceTrustOnThisHost(
  _preset: AgentTrustPreset,
  _workspacePath: string,
  _describeHost: () => WorkspaceTrustHost
): Promise<void> {}
