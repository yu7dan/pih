// How each agent's own CLI reports its version, where its releases are published, and how it updates.

import type { AgentCliUpdateAgent } from '../../shared/agent-launch/installation/agent-cli-update'
import type { parseCliVersion } from '../../shared/app-lifecycle/identity/app-version'
import type { AgentCliReleaseSource } from './agent-cli-latest-release'

export type AgentCliUpdatePlan =
  | { runnable: true; args: readonly string[] }
  | { runnable: false; command: string }

type AgentCliUpdateDefinition = {
  parseVersion?: typeof parseCliVersion
  updatesOutsideLauncher?: true
  latest: (
    installed: string,
    realPath: string,
    env?: Readonly<Record<string, string>>
  ) => AgentCliReleaseSource
  plan: (installed: string, realPath: string) => AgentCliUpdatePlan
}

export function isNpmInstall(realPath: string): boolean {
  return /[/\\]node_modules[/\\]/.test(realPath)
}

const AGENT_CLI_UPDATE_DEFINITIONS: Record<AgentCliUpdateAgent, AgentCliUpdateDefinition> = {
  pi: {
    latest: () => ({ kind: 'npm', package: '@earendil-works/pi-coding-agent' }),
    plan: () => ({
      runnable: false,
      command: 'npm install -g @earendil-works/pi-coding-agent@latest'
    })
  }
}

export function agentCliUpdateDefinition(agent: AgentCliUpdateAgent): AgentCliUpdateDefinition {
  return AGENT_CLI_UPDATE_DEFINITIONS[agent]
}
