import { ipcMain } from 'electron'
import type { RateLimitService } from '../rate-limits/service/rate-limit-service'
import type { IpcHandleRegistrar } from './lazy-ipc-handle-group'

export function registerRateLimitHandlers(
  rateLimits: RateLimitService,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle('rateLimits:get', () => rateLimits.getState())
  ipc.handle('rateLimits:refresh', (_event, displayedAccounts?: string[]) =>
    rateLimits.refresh(Array.isArray(displayedAccounts) ? displayedAccounts : [])
  )
  ipc.handle('rateLimits:refreshOnOwnerReturn', () => rateLimits.refreshOnOwnerReturn())
}
