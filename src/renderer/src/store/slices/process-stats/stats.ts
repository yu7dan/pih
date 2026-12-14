import type { StateCreator } from 'zustand'
import type { AppState } from '../../types'
import type { StatsSummary } from '../../../../../shared/diagnostics/process-stats-types'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { callRuntimeRpc } from '../../../runtime/rpc/calls/runtime-rpc-call'

/** Identifies the host whose Stats & Usage shows. */
export function statsHostKey(target: RuntimeClientTarget): string {
  return target.kind === 'environment' ? `environment:${target.environmentId}` : 'local'
}

export type StatsSlice = {
  statsSummary: StatsSummary | null
  /** The host Stats & Usage reads, picked with the Settings Host picker. */
  statsHost: RuntimeClientTarget
  /** Bumped on every new view (host switch, shown again, regained contact); work started under an older value stops and is dropped. */
  statsHostEpoch: number
  setStatsHost: (host: RuntimeClientTarget) => void
  /** Shown again, or contact came back: read the host again, keeping its numbers meanwhile. */
  renewStatsHostView: () => void
  fetchStatsSummary: () => Promise<void>
}

export const createStatsSlice: StateCreator<AppState, [], [], StatsSlice> = (set, get) => {
  const startView = (host: RuntimeClientTarget, patch: Partial<AppState>): void => {
    set({
      ...patch,
      statsHost: host,
      statsHostEpoch: get().statsHostEpoch + 1
    })
  }
  return {
    statsSummary: null,
    statsHost: { kind: 'local' },
    statsHostEpoch: 0,

    setStatsHost: (host) => {
      if (statsHostKey(get().statsHost) === statsHostKey(host)) {
        return
      }
      startView(host, { statsSummary: null })
    },

    renewStatsHostView: () => startView(get().statsHost, {}),

    fetchStatsSummary: async () => {
      const host = get().statsHost
      const epoch = get().statsHostEpoch
      try {
        const summary =
          host.kind === 'local'
            ? await window.api.stats.getSummary()
            : await callRuntimeRpc<StatsSummary>(host, 'stats.summary')
        // An answer from an earlier view, even of the same host, is stale.
        if (get().statsHostEpoch === epoch) {
          // A host without a stats collector answers `{}`.
          set({ statsSummary: typeof summary?.totalAgentsSpawned === 'number' ? summary : null })
        }
      } catch (err) {
        if (get().statsHostEpoch === epoch) {
          console.error('Failed to fetch stats summary:', err)
        }
      }
    }
  }
}
