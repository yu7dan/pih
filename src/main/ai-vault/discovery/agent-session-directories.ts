import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { resolveAbsoluteDirOverride } from '../../../shared/file-access/absolute-dir-override'

// Accept Pi/OMP home, agent, or sessions paths; an agent directory always nests sessions.
export function normalizeAgentSessionsDir(
  rawValue: string,
  agentHomeDirName: '.pi' | '.omp'
): string {
  const trimmed = rawValue.trim()
  if (!trimmed) {
    return join(homedir(), agentHomeDirName, 'agent', 'sessions')
  }
  const normalized = trimmed.replace(/[\\/]+$/, '')
  const leaf = basename(normalized)
  if (leaf === 'sessions') {
    return normalized
  }
  if (leaf === 'agent') {
    return join(normalized, 'sessions')
  }
  if (leaf === agentHomeDirName) {
    return join(normalized, 'agent', 'sessions')
  }
  return join(normalized, 'sessions')
}

function resolvedAgentDir(rawValue: string | undefined): string | null {
  const trimmed = rawValue?.trim()
  if (!trimmed) {
    return null
  }
  const expanded = trimmed === '~' ? homedir() : trimmed.replace(/^~(?=[\\/])/, homedir())
  const normalized = expanded.replace(/[\\/]+$/, '')
  return resolveAbsoluteDirOverride(normalized, '') || null
}

/** Pi's session root: explicit session dir, then account agent dir + sessions, then default home. */
export function piSessionsDir(
  input: {
    env?: Readonly<Record<string, string | undefined>>
    accountHomePath?: string
  } = {}
): string {
  const env = input.env ?? process.env
  const explicit = resolvedAgentDir(env.PI_CODING_AGENT_SESSION_DIR)
  if (explicit) {
    return explicit
  }
  const accountHome = resolvedAgentDir(input.accountHomePath)
  if (accountHome) {
    return join(accountHome, 'sessions')
  }
  const agentDir = resolvedAgentDir(env.PI_CODING_AGENT_DIR)
  if (agentDir) {
    return join(agentDir, 'sessions')
  }
  return join(homedir(), '.pi', 'agent', 'sessions')
}

function defaultPrimeAgentSessionsDir(): string {
  return join(homedir(), '.prime', 'agent', 'sessions')
}

// Pi/Prime expand leading ~ themselves; other CLIs such as Grok treat it literally.
function absoluteConfiguredDir(rawValue: string): string | null {
  const expanded = rawValue === '~' ? homedir() : rawValue.replace(/^~(?=[\\/])/, homedir())
  const normalized = expanded.replace(/[\\/]+$/, '')
  return resolveAbsoluteDirOverride(normalized, '') || null
}

// Prime always appends sessions, even when the configured agent directory is named sessions.
export function normalizePrimeAgentSessionsDir(rawAgentDir: string): string {
  const agentDir = absoluteConfiguredDir(rawAgentDir.trim())
  return agentDir ? join(agentDir, 'sessions') : defaultPrimeAgentSessionsDir()
}

// Explicit session-root overrides outrank the agent directory and are used verbatim.
export function primeAgentSessionsDirFromEnv(env: NodeJS.ProcessEnv = process.env): string {
  const sessionDir =
    env.PRIME_AGENT_SESSION_DIR?.trim() || env.PRIME_AGENT_CODING_AGENT_SESSION_DIR?.trim()
  if (sessionDir) {
    return absoluteConfiguredDir(sessionDir) ?? defaultPrimeAgentSessionsDir()
  }
  const agentDir = env.PRIME_AGENT_CODING_AGENT_DIR?.trim()
  return agentDir ? normalizePrimeAgentSessionsDir(agentDir) : defaultPrimeAgentSessionsDir()
}
