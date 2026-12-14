import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

const originalEnvironment = lazyZodSchema(() =>
  z.object({
    XDG_DATA_HOME: z.string().nullable(),
    XDG_STATE_HOME: z.string().nullable()
  })
)
const ORIGINAL_ENV = 'ORCA_DATA_ACCOUNT_ORIGINAL_ENV'
export const MANAGED_DATA_ACCOUNT_BASELINE_ENV_KEYS = ['XDG_DATA_HOME', 'XDG_STATE_HOME'] as const

export function restoreManagedDataAccountEnvironment(
  environment: Record<string, string | undefined>,
  restoreOriginal = true
): void {
  const provider = environment.ORCA_DATA_ACCOUNT_PROVIDER
  const dataHome = environment.ORCA_DATA_ACCOUNT_DATA_HOME
  if (!dataHome) {
    return
  }
  if (provider !== undefined && provider !== 'devin') {
    return
  }
  let original: z.infer<typeof originalEnvironment> | undefined
  try {
    const parsed = originalEnvironment.safeParse(JSON.parse(environment[ORIGINAL_ENV] ?? 'null'))
    if (restoreOriginal && parsed.success) {
      original = parsed.data
    }
  } catch {
    // Older panes have no baseline snapshot; strip only their owned overrides.
  }
  function restore(
    key: (typeof MANAGED_DATA_ACCOUNT_BASELINE_ENV_KEYS)[number],
    ownedValue: string | undefined
  ): void {
    if (ownedValue === undefined || environment[key] !== ownedValue) {
      return
    }
    const value = original?.[key]
    if (typeof value === 'string') {
      environment[key] = value
    } else {
      delete environment[key]
    }
  }
  restore('XDG_DATA_HOME', dataHome)
  restore('XDG_STATE_HOME', environment.ORCA_DATA_ACCOUNT_STATE_HOME)
  delete environment.ORCA_DATA_ACCOUNT_DATA_HOME
  delete environment.ORCA_DATA_ACCOUNT_STATE_HOME
  delete environment.ORCA_DATA_ACCOUNT_PROVIDER
  delete environment[ORIGINAL_ENV]
}
