import { dirname, join, resolve } from 'node:path'
import { SERVE_USER_DATA_PATH_ENV } from '../../../shared/remote-runtime/serve-supervisor/serve-user-data-path'
import { PIH_DEV_USER_DATA_DIR_NAME, PIH_ENV } from '../../../shared/pih-identity'
import { getPlatformUserDataPath } from './metadata'

/** Dev builds read PIH_DEV_USER_DATA_PATH rather than --user-data-dir. */
function launchesDevApp(env: NodeJS.ProcessEnv): boolean {
  return env[PIH_ENV.APP_EXECUTABLE_NEEDS_APP_ROOT] === '1'
}

/** Resolve absolutely: the launched child runs from the app root, not the caller’s cwd. */
export function resolveLaunchUserDataPath(env: NodeJS.ProcessEnv = process.env): string {
  const explicitUserDataPath = env[PIH_ENV.USER_DATA_PATH]
  if (explicitUserDataPath) {
    return resolve(explicitUserDataPath)
  }
  if (launchesDevApp(env)) {
    return resolve(
      env[PIH_ENV.DEV_USER_DATA_PATH] ||
        join(dirname(getPlatformUserDataPath()), PIH_DEV_USER_DATA_DIR_NAME)
    )
  }
  return getPlatformUserDataPath()
}

/** Pin the profile through both packaged and dev entry points. */
export function pinLaunchUserDataPath(
  args: string[],
  env: NodeJS.ProcessEnv,
  userDataPath: string
): { args: string[]; env: NodeJS.ProcessEnv } {
  const pinnedEnv: NodeJS.ProcessEnv = { ...env, [PIH_ENV.USER_DATA_PATH]: userDataPath }
  if (launchesDevApp(env)) {
    pinnedEnv[PIH_ENV.DEV_USER_DATA_PATH] = userDataPath
  }
  return { args: [...args, `--user-data-dir=${userDataPath}`], env: pinnedEnv }
}

/** Serve checks this profile before acquiring its instance lock. */
export function pinServeUserDataPath(
  args: string[],
  env: NodeJS.ProcessEnv,
  userDataPath: string
): { args: string[]; env: NodeJS.ProcessEnv } {
  const pinned = pinLaunchUserDataPath(args, env, userDataPath)
  return { args: pinned.args, env: { ...pinned.env, [SERVE_USER_DATA_PATH_ENV]: userDataPath } }
}
