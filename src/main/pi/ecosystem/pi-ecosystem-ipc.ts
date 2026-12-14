import { mkdir } from 'node:fs/promises'
import { shell } from 'electron'
import type { IpcHandleRegistrar } from '../../ipc/lazy-ipc-handle-group'
import {
  PiEcosystemDiscoverParamsSchema,
  PiEcosystemOpenFolderParamsSchema
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-params'
import type {
  PiEcosystemCatalog,
  PiEcosystemOpenFolderResult
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { collectPiEcosystemCatalog } from './pi-ecosystem-catalog'
import { resolvePiEcosystemRoots, resolvePiResourceDirectory } from './pi-ecosystem-paths'

export const PI_ECOSYSTEM_IPC_CHANNELS = ['piEcosystem:discover', 'piEcosystem:openFolder'] as const

export function registerPiEcosystemHandlers(ipc: IpcHandleRegistrar): void {
  ipc.handle(
    'piEcosystem:discover',
    async (_event, rawParams: unknown): Promise<PiEcosystemCatalog> => {
      const params = PiEcosystemDiscoverParamsSchema.parse(rawParams ?? {})
      return collectPiEcosystemCatalog(params.workspacePath ?? null)
    }
  )

  ipc.handle(
    'piEcosystem:openFolder',
    async (_event, rawParams: unknown): Promise<PiEcosystemOpenFolderResult> => {
      const params = PiEcosystemOpenFolderParamsSchema.parse(rawParams)
      const roots = resolvePiEcosystemRoots(params.workspacePath ?? null)
      const directory = resolvePiResourceDirectory(roots, params.scope, params.kind)
      if (!directory) {
        return {
          path: '',
          opened: false,
          error: 'Choose a workspace before opening project folders.'
        }
      }
      try {
        await mkdir(directory, { recursive: true })
      } catch (error) {
        return {
          path: directory,
          opened: false,
          error: error instanceof Error ? error.message : 'Could not create folder'
        }
      }
      const error = await shell.openPath(directory)
      return error ? { path: directory, opened: false, error } : { path: directory, opened: true }
    }
  )
}
