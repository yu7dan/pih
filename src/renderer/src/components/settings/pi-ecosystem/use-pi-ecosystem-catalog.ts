import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import type {
  PiEcosystemCatalog,
  PiEcosystemOpenFolderParams
} from '../../../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'

export function useActiveWorkspacePath(): string | null {
  return useAppStore((state) => {
    const activeId = state.activeWorktreeId
    if (!activeId) {
      return null
    }
    for (const worktrees of Object.values(state.worktreesByRepo)) {
      const match = worktrees.find((worktree) => worktree.id === activeId)
      if (match) {
        return match.path
      }
    }
    return null
  })
}

export type PiEcosystemCatalogState = {
  catalog: PiEcosystemCatalog | null
  loading: boolean
  error: string | null
  workspacePath: string | null
  reload: () => Promise<PiEcosystemCatalog | null>
  openFolder: (params: Omit<PiEcosystemOpenFolderParams, 'workspacePath'>) => Promise<void>
}

export function usePiEcosystemCatalog(): PiEcosystemCatalogState {
  const t = useTranslate()
  const workspacePath = useActiveWorkspacePath()
  const [catalog, setCatalog] = useState<PiEcosystemCatalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const reload = useCallback(async (): Promise<PiEcosystemCatalog | null> => {
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    setLoading(true)
    try {
      const next = await window.api.piEcosystem.discover({ workspacePath })
      if (!mountedRef.current || requestIdRef.current !== requestId) {
        return null
      }
      setCatalog(next)
      setError(null)
      return next
    } catch (cause) {
      if (!mountedRef.current || requestIdRef.current !== requestId) {
        return null
      }
      setError(cause instanceof Error ? cause.message : String(cause))
      return null
    } finally {
      if (mountedRef.current && requestIdRef.current === requestId) {
        setLoading(false)
      }
    }
  }, [workspacePath])

  useEffect(() => {
    void reload()
  }, [reload])

  const openFolder = useCallback(
    async (params: Omit<PiEcosystemOpenFolderParams, 'workspacePath'>): Promise<void> => {
      try {
        const result = await window.api.piEcosystem.openFolder({ ...params, workspacePath })
        if (!result.opened && mountedRef.current) {
          toast.error(
            result.error ??
              t('settings.piEcosystem.openFolderFailed', 'Could not open that folder.')
          )
        }
      } catch (cause) {
        if (mountedRef.current) {
          toast.error(
            cause instanceof Error
              ? cause.message
              : t('settings.piEcosystem.openFolderFailed', 'Could not open that folder.')
          )
        }
      }
    },
    [t, workspacePath]
  )

  return { catalog, loading, error, workspacePath, reload, openFolder }
}
