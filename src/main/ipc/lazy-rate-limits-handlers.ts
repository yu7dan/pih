import type { RateLimitService } from '../rate-limits/service/rate-limit-service'
import { registerLazyIpcHandleGroup } from './lazy-ipc-handle-group'

const RATE_LIMIT_IPC_CHANNELS = [
  'rateLimits:get',
  'rateLimits:refresh',
  'rateLimits:refreshOnOwnerReturn'
] as const

export function registerLazyRateLimitHandlers(rateLimits: RateLimitService): void {
  registerLazyIpcHandleGroup(RATE_LIMIT_IPC_CHANNELS, async (ipc) => {
    const { registerRateLimitHandlers } = await import('./rate-limits')
    registerRateLimitHandlers(rateLimits, ipc)
  })
}
