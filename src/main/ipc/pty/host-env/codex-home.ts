import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { isWslShellName } from '../../../../shared/shell/launch/local-windows-terminal-runtime'
import { parseWslPath } from '../../../wsl/filesystem/unc-path-access'
import { isWslTerminalSpawn } from './wsl-terminal-spawn'
import type { CodexAccountSelectionTarget, CodexPaneHomeRoute } from './types'

export const CODEX_HOME_ENV_KEYS = ['CODEX_HOME', 'ORCA_CODEX_HOME'] as const

export function shouldSkipCodexHomeEnvForWindowsShell(
  shellPath: string | undefined,
  cwd: string | undefined
): boolean {
  return isWslTerminalSpawn(shellPath, cwd)
}

export function shouldStripInheritedOrcaCodexHome(_args: {
  target: CodexAccountSelectionTarget
  selectedCodexHomePath: string | null
  skipCodexHomeEnv: boolean
  settings: GlobalSettings | undefined
}): boolean {
  return false
}

export function getCodexSelectionTargetForPty(
  shellPath: string | undefined,
  cwd: string | undefined,
  wslDistro?: string | null
): CodexAccountSelectionTarget {
  const wslPath = typeof cwd === 'string' ? parseWslPath(cwd) : null
  if (isWslShellName(shellPath) || wslPath) {
    return { runtime: 'wsl', wslDistro: wslPath?.distro ?? wslDistro ?? null }
  }
  return { runtime: 'host' }
}

export function recordCodexPaneAccountForSpawn(_args: {
  ptyId: string | undefined
  isDaemonHostSpawn: boolean
  isReattach: boolean
  pinnedByResume: boolean
  launchCodexHomePath: string | null
  target: CodexAccountSelectionTarget
  settings: GlobalSettings | undefined
}): void {}

export function snapshotCodexPaneHomeRoutes(
  _ptyIds: readonly (string | null | undefined)[]
): ReadonlyMap<string, CodexPaneHomeRoute | null> {
  return new Map()
}

export function codexReattachedHomeRouteField(
  _routes: ReadonlyMap<string, CodexPaneHomeRoute | null>,
  _ptyId: string,
  _reattached: boolean
): { reattachedHomeRoute?: CodexPaneHomeRoute | null } {
  return {}
}
