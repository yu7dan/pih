import {
  PRIMARY_AGENT_DIR_ENV_BY_KIND,
  SOURCE_AGENT_DIR_ENV_BY_KIND,
  type PiAgentKind
} from '../../../../shared/agent-launch/catalog/pi-agent-kind'
import { readSessionShellStartupEnvVar } from '../../../pty/shell-startup/shell-startup-env'
import {
  LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV,
  clearPiAgentDirAliases,
  mirrorPiSourceAgentDir,
  readPiOverlayAgentDir,
  readPiSourceAgentDir
} from '../../../../shared/agent-launch/environment/pih-agent-env'
import { AGENT_HOOK_RUNTIME_ENV_KEYS, ORCA_AGENT_SESSION_CALLER_ENV_KEYS } from './spawn-env-keys'
import { PARENT_AGENT_SESSION_STAMP_ENV_KEYS } from '../../../../shared/agent-launch/startup/parent-agent-session-env'

export function readEnvWithProcessFallback(
  baseEnv: Record<string, string>,
  key: string
): string | undefined {
  return baseEnv[key] ?? process.env[key]
}

function readPiEnvWithLegacyFallback(
  baseEnv: Record<string, string>,
  read: (env: Record<string, string | undefined>) => string | undefined
): string | undefined {
  return read(baseEnv) ?? read(process.env)
}

export function resolvePiAgentSourceDir(
  baseEnv: Record<string, string>,
  kind: PiAgentKind
): string | undefined {
  const sourceKey = SOURCE_AGENT_DIR_ENV_BY_KIND[kind]
  const primaryKey = PRIMARY_AGENT_DIR_ENV_BY_KIND[kind]

  const sourceDir =
    readPiEnvWithLegacyFallback(baseEnv, readPiSourceAgentDir) ??
    readEnvWithProcessFallback(baseEnv, sourceKey)
  if (sourceDir) {
    return sourceDir
  }

  const publicDir = readEnvWithProcessFallback(baseEnv, primaryKey)
  const ownOverlayDir = readPiEnvWithLegacyFallback(baseEnv, readPiOverlayAgentDir)
  if (publicDir && publicDir !== ownOverlayDir) {
    return publicDir
  }

  return readSessionShellStartupEnvVar(primaryKey, baseEnv)
}

export function resolveScopedPiAgentSourceDir(
  baseEnv: Record<string, string>,
  kind: PiAgentKind
): string | undefined {
  return (
    readPiEnvWithLegacyFallback(baseEnv, readPiSourceAgentDir) ??
    readEnvWithProcessFallback(baseEnv, SOURCE_AGENT_DIR_ENV_BY_KIND[kind])
  )
}

export function clearPiAgentShadowEnv(baseEnv: Record<string, string>, _kind: PiAgentKind): void {
  clearPiAgentDirAliases(baseEnv)
}

export function exposePiManagedExtensionEnv(
  baseEnv: Record<string, string>,
  _kind: PiAgentKind,
  managedEnv: Record<string, string>
): void {
  delete baseEnv.PIH_PI_CODING_AGENT_DIR
  delete baseEnv.ORCA_PI_CODING_AGENT_DIR
  mirrorPiSourceAgentDir(
    baseEnv,
    managedEnv.PIH_PI_SOURCE_AGENT_DIR ??
      managedEnv[LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV] ??
      managedEnv.ORCA_PI_SOURCE_AGENT_DIR
  )
}

export function mergePtyEnvDeletions(
  existingKeys: string[] | undefined,
  ...additionalKeyGroups: readonly (readonly string[])[]
): string[] | undefined {
  if (!existingKeys && additionalKeyGroups.every((keys) => keys.length === 0)) {
    return undefined
  }
  return Array.from(new Set([...(existingKeys ?? []), ...additionalKeyGroups.flat()]))
}

export function removeCodexHomeDeletionRequests(keys: string[] | undefined): string[] | undefined {
  return keys
}

export function getInheritedAgentHookEnvKeysToDelete(
  spawnEnv: Record<string, string> | undefined
): string[] {
  const env = spawnEnv ?? {}
  return [...AGENT_HOOK_RUNTIME_ENV_KEYS].filter((key) => env[key] === undefined)
}

export function getInheritedAgentSessionStampEnvKeysToDelete(
  spawnEnv: Record<string, string> | undefined
): string[] {
  const env = spawnEnv ?? {}
  return [
    ...PARENT_AGENT_SESSION_STAMP_ENV_KEYS.filter((key) => env[key] === undefined),
    ...ORCA_AGENT_SESSION_CALLER_ENV_KEYS
  ]
}
