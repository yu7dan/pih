import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'

let userData: string | null = null

/** The app's data folder, where a started chat's agent home is made: the test's own. */
export function stubUserData(): void {
  userData ??= mkdtempSync(join(tmpdir(), 'orca-teammate-user-data-'))
  vi.stubEnv('PIH_USER_DATA_PATH', userData)
  vi.stubEnv('ORCA_USER_DATA_PATH', userData)
}

export function cleanupTeammateUserData(): void {
  if (userData) {
    rmSync(userData, { recursive: true, force: true, maxRetries: 5 })
    userData = null
  }
}
