#!/usr/bin/env node

import { spawnSync } from 'node:child_process'
import { accessSync, constants, existsSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { prepareDevCliTerminalWrappers } from './dev-cli-terminal-wrapper.mjs'
import { resolveDevCliUserDataPath } from '../instance-isolation/dev-instance-isolation.mjs'

const scriptPath = realpathSync(import.meta.filename)
const scriptDir = path.dirname(scriptPath)
const repoRoot = path.resolve(scriptDir, '..', '..', '..', '..')
const cliEntry = process.env.PIH_DEV_CLI_ENTRY_PATH ?? path.join(repoRoot, 'out', 'cli', 'index.js')

delete process.env.PIH_CLI_HANDOFF

if (!existsSync(cliEntry)) {
  console.error("pih-dev: CLI not built yet. Run 'pnpm run build:cli' first.")
  process.exit(1)
}

process.env.PIH_USER_DATA_PATH = resolveDevCliUserDataPath({ repoRoot })
if (process.env.PIH_CLI_COMMAND) {
  console.error(
    `pih-dev: running this checkout's dev build on profile ${process.env.PIH_USER_DATA_PATH}, not this session's CLI (PIH_CLI_COMMAND=${process.env.PIH_CLI_COMMAND})`
  )
  if (process.platform !== 'win32') {
    process.env.PIH_CLI_COMMAND = scriptPath
  }
}
process.env.PIH_DEV_CLI_INVOCATION = '1'

const electronExecutable = getElectronExecutable()
if (!process.env.PIH_APP_EXECUTABLE && isRunnableFile(electronExecutable)) {
  process.env.PIH_APP_EXECUTABLE = electronExecutable
  process.env.PIH_APP_EXECUTABLE_NEEDS_APP_ROOT = '1'
}

prepareDevCliTerminalWrappers({
  repoRoot,
  userDataPath: process.env.PIH_USER_DATA_PATH,
  electronExecutable: process.env.PIH_APP_EXECUTABLE ?? electronExecutable
})

const result = spawnSync(process.execPath, [cliEntry, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: process.env
})

if (result.signal) {
  process.kill(process.pid, result.signal)
}
process.exit(result.status ?? (result.error ? 1 : 0))

function getElectronExecutable() {
  if (process.platform === 'win32') {
    return path.join(repoRoot, 'node_modules', 'electron', 'dist', 'electron.exe')
  }
  return path.join(repoRoot, 'node_modules', '.bin', 'electron')
}

function isRunnableFile(candidate) {
  try {
    const stats = statSync(candidate)
    if (!stats.isFile()) {
      return false
    }
    if (process.platform === 'win32') {
      return true
    }
    accessSync(candidate, constants.X_OK)
    return true
  } catch {
    return false
  }
}
