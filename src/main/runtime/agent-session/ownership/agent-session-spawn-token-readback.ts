/** Linux /proc exposes the child's PID-reuse-safe token even without recorded start time.
 * macOS/Windows return null: unavailable evidence proves neither liveness nor death. */

import { readFile } from 'node:fs/promises'
import type { AgentSessionProcessIdentity } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import {
  LEGACY_ORCA_AGENT_SESSION_SPAWN_TOKEN_ENV,
  ORCA_AGENT_SESSION_SPAWN_TOKEN_ENV
} from '../../../../shared/agent-session/lifecycle/launch/agent-session-caller-env'

function readEnvironValue(block: string, variable: string): string | null {
  for (const entry of block.split('\0')) {
    if (entry.startsWith(`${variable}=`)) {
      const value = entry.slice(variable.length + 1)
      return value.length > 0 ? value : null
    }
  }
  return null
}

export function spawnTokenFromEnvironBlock(
  block: string,
  variable: string = ORCA_AGENT_SESSION_SPAWN_TOKEN_ENV
): string | null {
  const token = readEnvironValue(block, variable)
  if (token !== null || variable !== ORCA_AGENT_SESSION_SPAWN_TOKEN_ENV) {
    return token
  }
  return readEnvironValue(block, LEGACY_ORCA_AGENT_SESSION_SPAWN_TOKEN_ENV)
}

export async function readEchoedAgentSessionSpawnToken(
  identity: AgentSessionProcessIdentity,
  platform: NodeJS.Platform = process.platform
): Promise<string | null> {
  if (platform !== 'linux') {
    return null
  }
  try {
    return spawnTokenFromEnvironBlock(await readFile(`/proc/${identity.pid}/environ`, 'utf-8'))
  } catch {
    return null
  }
}
