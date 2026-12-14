import { PIH_ENV } from '../../pih-identity'

export const PIH_PI_CODING_AGENT_DIR_ENV = PIH_ENV.PI_CODING_AGENT_DIR
export const PIH_PI_SOURCE_AGENT_DIR_ENV = PIH_ENV.PI_SOURCE_AGENT_DIR
export const LEGACY_ORCA_PI_CODING_AGENT_DIR_ENV = 'ORCA_PI_CODING_AGENT_DIR'
export const LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV = 'ORCA_PI_SOURCE_AGENT_DIR'

type EnvLike = Record<string, string | undefined>

export function readPiSourceAgentDir(env: EnvLike): string | undefined {
  return env[PIH_PI_SOURCE_AGENT_DIR_ENV] ?? env[LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV]
}

export function readPiOverlayAgentDir(env: EnvLike): string | undefined {
  return env[PIH_PI_CODING_AGENT_DIR_ENV] ?? env[LEGACY_ORCA_PI_CODING_AGENT_DIR_ENV]
}

export function mirrorPiSourceAgentDir(
  env: Record<string, string>,
  value: string | undefined
): void {
  if (value) {
    env[PIH_PI_SOURCE_AGENT_DIR_ENV] = value
    env[LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV] = value
  } else {
    delete env[PIH_PI_SOURCE_AGENT_DIR_ENV]
    delete env[LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV]
  }
}

export function clearPiAgentDirAliases(env: Record<string, string>): void {
  delete env[PIH_PI_CODING_AGENT_DIR_ENV]
  delete env[LEGACY_ORCA_PI_CODING_AGENT_DIR_ENV]
  delete env[PIH_PI_SOURCE_AGENT_DIR_ENV]
  delete env[LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV]
}
