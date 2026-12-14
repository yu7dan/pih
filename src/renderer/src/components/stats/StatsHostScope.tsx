import { useEffect, useLayoutEffect, useState } from 'react'
import { useAppStore } from '../../store'
import { useTranslate } from '@/i18n/use-translate'
import { statsHostKey } from '../../store/slices/process-stats/stats'
import { subscribeRuntimeHostContactRegained } from '../../runtime/hosts/connections/runtime-host-contact-regained'
import type { RuntimeClientTarget } from '../../../../shared/remote-runtime/host-catalog/runtime-client-target'

export type StatsHost = {
  target: RuntimeClientTarget
  /** Null for this computer. */
  name: string | null
}

/** Points the stats store at `host`, rendering nothing until it does, so no other host's numbers show. */
export function StatsHostScope({
  host,
  children
}: {
  host: StatsHost
  /** `view` changes with every new store view, so panes keyed on it read again. */
  children: (view: number) => React.ReactNode
}): React.JSX.Element | null {
  const key = statsHostKey(host.target)
  const shown = useAppStore((state) => statsHostKey(state.statsHost) === key)
  const view = useAppStore((state) => state.statsHostEpoch)
  const setStatsHost = useAppStore((state) => state.setStatsHost)
  const renewStatsHostView = useAppStore((state) => state.renewStatsHostView)
  const environmentId = host.target.kind === 'environment' ? host.target.environmentId : null
  const [started, setStarted] = useState(false)
  useEffect(
    () =>
      environmentId
        ? subscribeRuntimeHostContactRegained(environmentId, renewStatsHostView)
        : undefined,
    [environmentId, renewStatsHostView]
  )
  useLayoutEffect(() => {
    if (environmentId === null) {
      setStatsHost({ kind: 'local' })
    } else if (statsHostKey(useAppStore.getState().statsHost) === key) {
      renewStatsHostView()
    } else {
      setStatsHost({ kind: 'environment', environmentId })
    }
    setStarted(true)
  }, [environmentId, key, setStatsHost, renewStatsHostView])
  return shown && started ? <>{children(view)}</> : null
}

export function StatsHostCaption({ name }: { name: string }): React.JSX.Element {
  const t = useTranslate()
  return (
    <p className="px-1 text-xs text-muted-foreground">
      {t('auto.components.stats.StatsHostScope.remoteCaption', 'Stats recorded on {{value0}}.', {
        value0: name
      })}
    </p>
  )
}
