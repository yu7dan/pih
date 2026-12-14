// Where each agent keeps its own MCP servers on this host, and how each file spells them.
import { join } from 'node:path'
import type { AgentMcpConfigDialect } from '../../../shared/mcp/agent-mcp-config-entry'

export const MCP_CONFIG_AGENTS = ['pi'] as const
export type McpConfigAgent = (typeof MCP_CONFIG_AGENTS)[number]

export type AgentMcpConfigLocation = {
  agent: McpConfigAgent
  path: string
  format: 'json' | 'toml'
  scope: 'user' | 'project'
}

export type AgentMcpConfigContext = {
  homeDir: string
  env: NodeJS.ProcessEnv
  platform: NodeJS.Platform
  forLaunch?: boolean
}

const envDir = (env: NodeJS.ProcessEnv, name: string): string | undefined =>
  env[name]?.trim() || undefined

async function userFiles(_agent: McpConfigAgent, context: AgentMcpConfigContext): Promise<string[]> {
  const { homeDir, env } = context
  return [join(envDir(env, 'PI_CODING_AGENT_DIR') ?? join(homeDir, '.pi', 'agent'), 'mcp.json')]
}

function projectFiles(_agent: McpConfigAgent, projectPath: string): string[] {
  return [join(projectPath, '.pi', 'mcp.json')]
}

export function agentMcpProjectConfigLocations(
  agent: McpConfigAgent,
  projectPath: string
): AgentMcpConfigLocation[] {
  return projectFiles(agent, projectPath).map((path) => ({
    agent,
    path,
    format: 'json' as const,
    scope: 'project' as const
  }))
}

export async function agentMcpConfigLocations(
  agent: McpConfigAgent,
  context: AgentMcpConfigContext,
  projectPath?: string
): Promise<AgentMcpConfigLocation[]> {
  return [
    ...(await userFiles(agent, context)).map((path) => ({
      agent,
      path,
      format: 'json' as const,
      scope: 'user' as const
    })),
    ...(projectPath ? agentMcpProjectConfigLocations(agent, projectPath) : [])
  ]
}

export type AgentMcpServerBlock = {
  path: string[]
  dialect: AgentMcpConfigDialect
  projectPath?: string
  disabledNames?: ReadonlySet<string>
  restrictedNames?: ReadonlySet<string>
}

export function agentMcpServerBlocks(
  _location: AgentMcpConfigLocation,
  _parsed: Record<string, unknown>,
  _skipProject: (projectPath: string) => boolean
): AgentMcpServerBlock[] {
  return [{ path: ['mcpServers'], dialect: 'pi-json' }]
}
