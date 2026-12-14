import { access } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import {
  classifyDaemonAppVersionMatch,
  classifyDaemonPtyCwd,
  classifyDaemonSpawnerPath,
  type DaemonAdoptedAppVersionMatch,
  type DaemonCodeIdentity,
  type DaemonSpawnerPathClass
} from '../../../shared/diagnostics/daemon-mac-identity'
import { getDaemonMacCodeIdentity } from '../executable-host/macos/daemon-mac-code-identity'
import {
  getMacDaemonBundleRoot,
  MAC_DAEMON_COPY_PREFIX
} from '../executable-host/macos/macos-daemon-bundle'
import { enumerateDirectoryOnce } from '../permissions/directory-enumeration-probe'
import type { ParsedDaemonPid } from '../endpoint/identity/daemon-pid-file-parse'
import type { MacDaemonTccAttributionHealth } from '../permissions/daemon-tcc-attribution'
import type { DaemonEndpointIdentity } from '../protocol/daemon-hello-protocol'
import {
  clearDaemonFolderAccessMismatch,
  recordDaemonFolderAccessMismatch
} from '../permissions/daemon-folder-access-mismatch'

export type DaemonAdoptionOrigin = {
  app_version_match: DaemonAdoptedAppVersionMatch
  code_identity: DaemonCodeIdentity
  spawner_path_class: DaemonSpawnerPathClass
}

function stableCopyPrefix(): string | null {
  try {
    return join(
      getMacDaemonBundleRoot(getAppEnvironment().getPath('userData')),
      MAC_DAEMON_COPY_PREFIX
    )
  } catch {
    return null
  }
}

export async function classifyDaemonAdoptionOrigin(
  pidRecord: ParsedDaemonPid | null
): Promise<DaemonAdoptionOrigin> {
  const appVersionMatch = classifyDaemonAppVersionMatch(
    pidRecord?.appVersion,
    getAppEnvironment().getVersion()
  )
  const spawnerExecPath = pidRecord?.spawnerExecPath ?? null
  const spawnerExists =
    spawnerExecPath !== null &&
    (await access(spawnerExecPath).then(
      () => true,
      () => false
    ))
  const spawnerPathClass: DaemonSpawnerPathClass = classifyDaemonSpawnerPath(
    spawnerExecPath,
    () => spawnerExists,
    stableCopyPrefix()
  )
  return {
    app_version_match: appVersionMatch,
    code_identity: await getDaemonMacCodeIdentity(pidRecord?.pid),
    spawner_path_class: spawnerPathClass
  }
}

export async function trackDaemonAdopted(
  _pidRecord: ParsedDaemonPid | null,
  _tccAttribution: MacDaemonTccAttributionHealth,
  _liveSessionCount: number | null
): Promise<void> {}

/** Confirm daemon denial with one app-side directory read for the local folder-access notice. */
export async function hasDaemonPtyCwdDenialDiverged(
  cwd: string | undefined,
  cwdReadableByDaemon: boolean | undefined
): Promise<boolean> {
  try {
    if (process.platform !== 'darwin' || !cwd || cwdReadableByDaemon !== false) {
      return false
    }
    return (await enumerateDirectoryOnce(cwd)) === 'ok'
  } catch {
    return false
  }
}

export async function trackDaemonPtyCwdVerdict(
  _event: 'daemon_pty_cwd_denied' | 'daemon_pty_cwd_readable',
  _cwd: string,
  _pidPath: string | null
): Promise<void> {}

type PendingDenial = { reallowed: boolean }
const pendingDenials = new Map<string, Set<PendingDenial>>()

function trackPendingDenial(key: string): { denial: PendingDenial; settle: () => void } {
  const denial: PendingDenial = { reallowed: false }
  const pending = pendingDenials.get(key) ?? new Set<PendingDenial>()
  pendingDenials.set(key, pending.add(denial))
  return {
    denial,
    settle: () => {
      pending.delete(denial)
      if (pending.size === 0 && pendingDenials.get(key) === pending) {
        pendingDenials.delete(key)
      }
    }
  }
}

/** Do not await: the app-side directory read can wait indefinitely on a macOS permission prompt. */
export async function reportDaemonPtyCwdVerdict(args: {
  cwd: string | undefined
  cwdReadableByDaemon: boolean | undefined
  pidPath: string | null
  daemonIdentity: DaemonEndpointIdentity | null
}): Promise<void> {
  try {
    const { cwd } = args
    if (!cwd) {
      return
    }
    const cwdClass = classifyDaemonPtyCwd(cwd, homedir())
    const helperClass = `${args.daemonIdentity?.pid}:${args.daemonIdentity?.launchNonce}:${cwdClass}`
    if (args.cwdReadableByDaemon === true) {
      for (const denial of pendingDenials.get(helperClass) ?? []) {
        denial.reallowed = true
      }
      clearDaemonFolderAccessMismatch(args.daemonIdentity, cwd)
      return
    }
    const { denial, settle } = trackPendingDenial(helperClass)
    let diverged = false
    try {
      diverged = await hasDaemonPtyCwdDenialDiverged(cwd, args.cwdReadableByDaemon)
    } finally {
      settle()
    }
    if (!diverged || denial.reallowed) {
      return
    }
    recordDaemonFolderAccessMismatch(args.daemonIdentity, cwd)
  } catch {
    // Best-effort evidence; a spawn must not fail because the notice could not be recorded.
  }
}
