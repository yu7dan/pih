import { basename } from 'node:path'
import { RuntimeClientError } from '../../runtime/connection/types'

// A packaged launcher and a shared tool process publish PIH_CLI_COMMAND (legacy ORCA_CLI_COMMAND) as their executable's path.
function compatibilityCommand(
  raw: string | undefined
): 'orca' | 'orca-ide' | 'orca-dev' | undefined {
  const name = basename((raw ?? '').trim().replaceAll('\\', '/'))
    .replace(/\.(exe|cmd)$/i, '')
    .toLowerCase()
  // Legacy RPC parameters accept only the orca spellings; map pih launcher names onto them.
  if (name === 'orca' || name === 'pih') {
    return 'orca'
  }
  if (name === 'orca-ide' || name === 'pih-ide') {
    return 'orca-ide'
  }
  return name === 'orca-dev' || name === 'pih-dev' ? 'orca-dev' : undefined
}

function configuredCliCommand(env: NodeJS.ProcessEnv = process.env): string | undefined {
  return env.PIH_CLI_COMMAND?.trim() || env.ORCA_CLI_COMMAND?.trim() || undefined
}

function packagedWindowsLauncher(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    env.PIH_WINDOWS_PACKAGED_CLI_LAUNCHER === '1' || env.ORCA_WINDOWS_PACKAGED_CLI_LAUNCHER === '1'
  )
}

export function resolveCompatibilityCliCommand(): 'orca' | 'orca-ide' | 'orca-dev' {
  return (
    compatibilityCommand(configuredCliCommand()) ??
    (process.platform === 'linux' ? 'orca-ide' : 'orca')
  )
}

export function resolvePackagedWindowsCompatibilityCommand(): 'orca' | 'orca-ide' | undefined {
  if (!packagedWindowsLauncher()) {
    return undefined
  }
  const command = compatibilityCommand(configuredCliCommand())
  if (command === 'orca' || command === 'orca-ide') {
    return command
  }
  throw new RuntimeClientError(
    'invalid_argument',
    'The packaged Pih launcher did not provide a valid resume command. No question was created.'
  )
}

export async function flushOrchestrationStdout(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    process.stdout.write('', (error) => {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export function isDevCliInvocation(): boolean {
  return (
    process.env.PIH_DEV_CLI_INVOCATION === '1' ||
    process.env.ORCA_DEV_CLI_INVOCATION === '1' ||
    (process.env.PIH_USER_DATA_PATH?.includes('pih-dev') ?? false) ||
    (process.env.ORCA_USER_DATA_PATH?.includes('orca-dev') ?? false)
  )
}

// Pih terminals advertise their shim via PIH_CLI_COMMAND; dev launchers are `pih-dev`; SSH/headless stays `pih`.
export function resolveInvokedCliCommand(): string {
  const configured = configuredCliCommand()
  if (configured) {
    return basename(configured.replaceAll('\\', '/')).replace(/\.(exe|cmd)$/i, '')
  }
  return isDevCliInvocation() ? 'pih-dev' : 'pih'
}
