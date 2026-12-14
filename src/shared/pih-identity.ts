/**
 * Canonical Pih runtime identity and isolation constants.
 *
 * Pih is derived from stablyai/orca (MIT) and MUST remain 100% isolated from any
 * co-resident Orca installation on the same machine (filesystem, Electron userData,
 * sockets, named pipes, launchd labels, Keychain service names, protocol scheme,
 * CLI names, and environment variables).
 */
export const PIH_PACKAGE_NAME = 'pih'
export const PIH_APP_NAME = 'Pih'
export const PIH_DEV_APP_NAME = 'Pih Dev'

export const PIH_APP_ID = 'dev.pih.app'
export const PIH_DEV_APP_ID = 'dev.pih.app.dev'
export const PIH_COMPUTER_USE_BUNDLE_ID = 'dev.pih.app.computer-use'
export const PIH_MENU_BAR_BUNDLE_ID = 'dev.pih.app.menu-bar'
export const PIH_SERVE_LAUNCHD_LABEL_PREFIX = 'dev.pih.app.serve'

export const PIH_PROTOCOL_SCHEME = 'pih'
export const PIH_CLI_COMMAND = 'pih'
export const PIH_DEV_CLI_COMMAND = 'pih-dev'
export const PIH_CONFIG_FILENAME = 'pih.yaml'

export const PIH_HOME_DIR_NAME = '.pih'
export const PIH_USER_DATA_DIR_NAME = 'Pih'
export const PIH_DEV_USER_DATA_DIR_NAME = 'pih-dev'
export const PIH_WORKTREE_DEV_USER_DATA_DIR_NAME = 'pih-dev-wt'
export const PIH_WORKSPACES_PARENT_DIR_NAME = 'pih'
export const PIH_WORKSPACES_SUBDIR_NAME = 'workspaces'

export const PIH_DATA_FILENAME = 'pih-data.json'
export const PIH_PROFILE_INDEX_FILENAME = 'pih-profile-index.json'
export const PIH_RUNTIME_METADATA_FILENAME = 'pih-runtime.json'
export const PIH_SHORT_DAEMON_SOCKET_DIR_PREFIX = '/tmp/.pih-daemon-'
export const PIH_WINDOWS_DAEMON_PIPE_PREFIX = 'pih-terminal-host'
export const PIH_DAEMON_PROCESS_NAME = 'pih-agents'

export const PIH_KEYCHAIN_SERVICE = 'dev.pih.app'
export const PIH_HEADLESS_KEYCHAIN_SERVICE = 'pih-headless-secret-store'

export const PIH_ENV = {
  HOME: 'PIH_HOME',
  USER_DATA: 'PIH_USER_DATA',
  USER_DATA_PATH: 'PIH_USER_DATA_PATH',
  DEV_USER_DATA_PATH: 'PIH_DEV_USER_DATA_PATH',
  DEV_PROFILE: 'PIH_DEV_PROFILE',
  DEV_REPO_ROOT: 'PIH_DEV_REPO_ROOT',
  DEV_INSTANCE_KEY: 'PIH_DEV_INSTANCE_KEY',
  DEV_BRANCH: 'PIH_DEV_BRANCH',
  DEV_WORKTREE_NAME: 'PIH_DEV_WORKTREE_NAME',
  DEV_INSTANCE_LABEL: 'PIH_DEV_INSTANCE_LABEL',
  DEV_DOCK_TITLE: 'PIH_DEV_DOCK_TITLE',
  DEV_RENDERER_PORT: 'PIH_DEV_RENDERER_PORT',
  DEV_CLI_INVOCATION: 'PIH_DEV_CLI_INVOCATION',
  APP_EXECUTABLE: 'PIH_APP_EXECUTABLE',
  APP_EXECUTABLE_NEEDS_APP_ROOT: 'PIH_APP_EXECUTABLE_NEEDS_APP_ROOT',
  APP_VERSION: 'PIH_APP_VERSION',
  CLI_COMMAND: 'PIH_CLI_COMMAND',
  ENVIRONMENT: 'PIH_ENVIRONMENT',
  PAIRING_CODE: 'PIH_PAIRING_CODE',
  CHAT_SCRATCH_DIR: 'PIH_CHAT_SCRATCH_DIR',
  SERVE_USER_DATA_PATH: 'PIH_SERVE_USER_DATA_PATH',
  TELEMETRY_DISABLED: 'PIH_TELEMETRY_DISABLED',
  DISABLE_HTTP2: 'PIH_DISABLE_HTTP2',
  AGENT_SESSION_ID: 'PIH_AGENT_SESSION_ID',
  AGENT_SESSION_SPAWN_TOKEN: 'PIH_AGENT_SESSION_SPAWN_TOKEN',
  AGENT_SESSION_TOOL_TOKEN: 'PIH_AGENT_SESSION_TOOL_TOKEN',
  PI_CODING_AGENT_DIR: 'PIH_PI_CODING_AGENT_DIR',
  PI_SOURCE_AGENT_DIR: 'PIH_PI_SOURCE_AGENT_DIR'
} as const

/**
 * Inherited host Orca environment variables that Pih MUST ignore and strip at startup
 * so launching Pih from inside an Orca terminal or agent session NEVER talks back to
 * or writes into the host Orca instance.
 */
export const INHERITED_ORCA_HOST_ENV_KEYS = [
  'ORCA_HOME',
  'ORCA_USER_DATA',
  'ORCA_USER_DATA_PATH',
  'ORCA_DEV_USER_DATA_PATH',
  'ORCA_DEV_PROFILE',
  'ORCA_DEV_REPO_ROOT',
  'ORCA_DEV_INSTANCE_KEY',
  'ORCA_DEV_BRANCH',
  'ORCA_DEV_WORKTREE_NAME',
  'ORCA_DEV_INSTANCE_LABEL',
  'ORCA_DEV_DOCK_TITLE',
  'ORCA_DEV_RENDERER_PORT',
  'ORCA_DEV_CLI_INVOCATION',
  'ORCA_CLI_COMMAND',
  'ORCA_CLI_BIN_DIR',
  'ORCA_CLI_HANDOFF',
  'ORCA_ENVIRONMENT',
  'ORCA_PAIRING_CODE',
  'ORCA_CHAT_SCRATCH_DIR',
  'ORCA_SERVE_USER_DATA_PATH',
  'ORCA_APP_EXECUTABLE',
  'ORCA_APP_EXECUTABLE_NEEDS_APP_ROOT',
  'ORCA_APP_VERSION',
  'ORCA_PI_CODING_AGENT_DIR',
  'ORCA_PI_SOURCE_AGENT_DIR',
  'ORCA_AGENT_SESSION_ID',
  'ORCA_AGENT_SESSION_SPAWN_TOKEN',
  'ORCA_AGENT_SESSION_TOOL_TOKEN',
  'ORCA_STRUCTURED_SESSION',
  'ORCA_ORCHESTRATION_COMPATIBILITY_HOST_KIND',
  'ORCA_ORCHESTRATION_COMPATIBILITY_HOST_ID',
  'ORCA_ORCHESTRATION_COMPATIBILITY_HOST_INCARNATION',
  'ORCA_ORCHESTRATION_COMPATIBILITY_ATTACHMENT',
  'ORCA_PANE_KEY',
  'ORCA_TAB_ID',
  'ORCA_WORKTREE_ID',
  'ORCA_TERMINAL_HANDLE',
  'ORCA_WORKSPACE_ID',
  'ORCA_WORKSPACE_ROOT',
  'ORCA_PROJECT_GROUP_ID',
  'ORCA_AGENT_LAUNCH_TOKEN'
] as const

/** Host Orca env families that are always stripped, including keys added by newer Orca builds. */
export const INHERITED_ORCA_HOST_ENV_KEY_PREFIXES = [
  'ORCA_PI_',
  'ORCA_AGENT_SESSION_',
  'ORCA_ORCHESTRATION_'
] as const

export function isInheritedOrcaHostEnvKey(key: string): boolean {
  return (
    (INHERITED_ORCA_HOST_ENV_KEYS as readonly string[]).includes(key) ||
    INHERITED_ORCA_HOST_ENV_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
  )
}

/** Resolve Pih's home directory (`PIH_HOME` if set, otherwise `~/.pih`). Ignores `ORCA_HOME`. */
export function resolvePihHomeDir(
  env: NodeJS.ProcessEnv = process.env,
  homeDir: string = env.HOME ?? env.USERPROFILE ?? ''
): string {
  const explicit = env[PIH_ENV.HOME]?.trim()
  if (explicit) {
    return explicit
  }
  const trimmedHome = homeDir.replace(/[\\/]+$/, '')
  return trimmedHome ? `${trimmedHome}/${PIH_HOME_DIR_NAME}` : PIH_HOME_DIR_NAME
}

/** Strip inherited host `ORCA_*` environment variables so Pih never talks back to a host Orca process. */
export function stripInheritedOrcaHostEnv(env: NodeJS.ProcessEnv = process.env): void {
  for (const key of INHERITED_ORCA_HOST_ENV_KEYS) {
    delete env[key]
  }
  for (const key of Object.keys(env)) {
    if (isInheritedOrcaHostEnvKey(key)) {
      delete env[key]
    }
  }
}
