import type { ProviderChild } from './provider-child'
import {
  terminateDescendantSnapshotWithVerdict,
  type DescendantTreeVerdict
} from '../pty/process-retirement/pty-descendant-exit-verification'
import {
  captureDescendantSnapshot,
  type DescendantSnapshot
} from '../pty/process-retirement/pty-descendant-termination'
import { terminateWindowsProcessTree } from '../pty/process-retirement/windows-process-tree-kill'
import {
  createWindowsProcessTreeJudge,
  type WindowsProcessIdentity,
  type WindowsProcessTreeJobControls
} from '../windows/windows-process-tree-identity'
import { mergeProviderDescendantSnapshots } from './provider-child-tree-snapshot'
import { killProviderWriter } from './provider-process-teardown'
import { FORCED_EXIT_MS } from './provider-child-exit-proof-ladder'

const TREE_VERDICT_TRUST: Record<DescendantTreeVerdict, number> = {
  unverifiable: 0,
  live: 1,
  exited: 2
}

type ReapableChild = Pick<ProviderChild, 'pid' | 'kill' | 'leaderExited'>

function admissibleTree(
  captured: DescendantSnapshot | null,
  exited: boolean
): DescendantSnapshot | null {
  if (!captured || exited) {
    return null
  }
  return captured.rootPgid === null || !captured.root ? null : captured
}

export type ProviderChildTreeReaperDeps = {
  site: string
  platform?: NodeJS.Platform
  supervised?: boolean
  exited?: () => boolean
  captureDescendants?: (rootPid: number) => Promise<DescendantSnapshot | null>
  terminateDescendants?: (snapshot: DescendantSnapshot) => Promise<DescendantTreeVerdict>
  terminateWindowsTree?: (rootPid: number) => Promise<boolean>
  windowsRootExit?: Promise<void>
  windowsJob?: WindowsProcessTreeJobControls
  windowsRootIdentity?: WindowsProcessIdentity | null
  windowsRootHandleReleasedAtMs?: () => number | null
  log?: (event: string, details?: Record<string, unknown>) => void
}

export type ProviderChildTreeReaper = {
  capture(): Promise<void>
  refresh?: () => Promise<void>
  reap(): Promise<DescendantTreeVerdict>
  readonly treeVerdict: DescendantTreeVerdict
  readonly forcedReapAttempted: boolean
  readonly killDelivered?: boolean
  readonly treeUnobservable?: boolean
}

export function createProviderChildTreeReaper(
  child: ReapableChild,
  deps: ProviderChildTreeReaperDeps
): ProviderChildTreeReaper {
  const platform = deps.platform ?? process.platform
  const exited = (): boolean => child.leaderExited === true || deps.exited?.() === true
  const snapshots = platform !== 'win32'
  const capture = deps.captureDescendants ?? captureDescendantSnapshot
  let snapshot: DescendantSnapshot | null | undefined
  let observed = false
  let capturing: Promise<void> | null = null
  let refreshing: Promise<void> | null = null
  let queuedRefresh: Promise<void> | null = null
  let inFlight: Promise<DescendantTreeVerdict> | null = null
  let treeVerdict: DescendantTreeVerdict = 'unverifiable'
  let forcedReapAttempted = false
  let killDelivered = false
  const windowsJudge = createWindowsProcessTreeJudge({
    site: deps.site,
    rootExit: deps.windowsRootExit,
    forcedExitMs: FORCED_EXIT_MS,
    exited,
    terminateTree:
      deps.terminateWindowsTree ??
      ((pid: number) => terminateWindowsProcessTree(pid, { site: deps.site })),
    terminateRoot: () => (exited() ? false : child.kill('SIGKILL')),
    job: deps.windowsJob,
    rootIdentity: deps.windowsRootIdentity,
    rootHandleReleasedAtMs: deps.windowsRootHandleReleasedAtMs,
    log: deps.log,
    onKillDelivered: () => {
      killDelivered = true
    }
  })

  function captureOnce(): Promise<void> {
    if (!snapshots) {
      return Promise.resolve()
    }
    if (refreshing) {
      return refreshing.then(() => queuedRefresh ?? undefined)
    }
    if (snapshot !== undefined) {
      return Promise.resolve()
    }
    if (capturing) {
      return capturing.then(() => queuedRefresh ?? undefined)
    }
    const rootPid = child.pid
    if (!rootPid || exited()) {
      snapshot = exited() ? null : snapshot
      return Promise.resolve()
    }
    capturing = capture(rootPid)
      .catch(() => null)
      .then((captured) => {
        const rootExited = exited()
        const tree = admissibleTree(captured, rootExited)
        if (tree) {
          snapshot = tree
          observed = true
        } else if (rootExited) {
          snapshot = null
        } else {
          snapshot = undefined
        }
      })
      .finally(() => {
        capturing = null
      })
    return capturing
  }

  function startRefresh(): Promise<void> {
    const rootPid = child.pid
    if (exited() || !rootPid) {
      return Promise.resolve()
    }
    const operation = (async () => {
      const captured = await capture(rootPid).catch(() => null)
      if (exited()) {
        return
      }
      const tree = admissibleTree(captured, false)
      if (!tree) {
        return
      }
      if (snapshot === undefined) {
        snapshot = tree
        observed = true
        return
      }
      if (snapshot !== null) {
        snapshot = mergeProviderDescendantSnapshots(snapshot, tree)
      }
    })()
    refreshing = operation
    const clearRefreshing = (): void => {
      if (refreshing === operation) {
        refreshing = null
      }
    }
    void operation.then(clearRefreshing, clearRefreshing)
    return operation
  }

  function queueRefreshAfter(pending: Promise<void>): Promise<void> {
    if (queuedRefresh) {
      return queuedRefresh
    }
    const operation = pending.then(() => (exited() ? undefined : startRefresh()))
    queuedRefresh = operation
    const clearQueuedRefresh = (): void => {
      if (queuedRefresh === operation) {
        queuedRefresh = null
      }
    }
    void operation.then(clearQueuedRefresh, clearQueuedRefresh)
    return operation
  }

  async function refresh(): Promise<void> {
    if (!snapshots) {
      return
    }
    const pending = capturing ?? refreshing
    if (pending) {
      await queueRefreshAfter(pending)
      return
    }
    if (queuedRefresh) {
      await queuedRefresh
      return
    }
    try {
      await startRefresh()
    } catch {}
  }

  async function judgeTree(): Promise<DescendantTreeVerdict> {
    const killRoot = (): void => {
      if (!exited()) {
        killDelivered = killProviderWriter(child, snapshot ?? null, deps) || killDelivered
      }
    }
    const rootPid = child.pid
    if (!rootPid) {
      return exited() ? 'exited' : 'unverifiable'
    }
    if (!exited()) {
      forcedReapAttempted = true
    }
    if (!snapshots) {
      return windowsJudge.judge(rootPid)
    }
    await captureOnce()
    if (!snapshot) {
      killRoot()
      return 'unverifiable'
    }
    if (snapshot.descendants.length === 0) {
      killRoot()
      return 'exited'
    }
    const verdictPromise = deps.terminateDescendants
      ? deps.terminateDescendants(snapshot)
      : terminateDescendantSnapshotWithVerdict(snapshot, {
          requireIdentityBeforeSignal: true
        })
    killRoot()
    return verdictPromise
  }

  return {
    capture: captureOnce,
    refresh,
    reap() {
      if (inFlight) {
        return inFlight
      }
      const attempt = judgeTree()
        .catch((): DescendantTreeVerdict => 'unverifiable')
        .then((verdict) => {
          treeVerdict =
            TREE_VERDICT_TRUST[verdict] > TREE_VERDICT_TRUST[treeVerdict] ? verdict : treeVerdict
          return verdict
        })
      inFlight = attempt
      void attempt.finally(() => {
        if (inFlight === attempt) {
          inFlight = null
        }
      })
      return attempt
    },
    get treeVerdict() {
      return treeVerdict
    },
    get killDelivered() {
      return killDelivered
    },
    get forcedReapAttempted() {
      return forcedReapAttempted
    },
    get treeUnobservable() {
      return (snapshots ? !observed : windowsJudge.isUnobservable(child.pid)) && exited()
    }
  }
}
