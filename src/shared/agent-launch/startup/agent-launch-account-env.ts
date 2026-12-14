import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

export const AGENT_LAUNCH_ACCOUNT_ENV_KEYS = ['PI_CODING_AGENT_DIR'] as const

export type AgentLaunchAccountEnvKey = (typeof AGENT_LAUNCH_ACCOUNT_ENV_KEYS)[number]

const MAX_ACCOUNT_PATH_LENGTH = 4096

function isAccountEnvKey(key: string): key is AgentLaunchAccountEnvKey {
  return AGENT_LAUNCH_ACCOUNT_ENV_KEYS.some((allowed) => allowed === key)
}

function isAccountPath(value: string): boolean {
  if (value.length === 0 || value.length > MAX_ACCOUNT_PATH_LENGTH || /[\0\r\n]/.test(value)) {
    return false
  }
  if (!value.startsWith('/')) {
    return false
  }
  return !value.split('/').includes('..')
}

export const AgentLaunchAccountEnv = lazyZodSchema(() =>
  z.record(z.string(), z.string()).superRefine((env, ctx) => {
    for (const [key, value] of Object.entries(env)) {
      if (!isAccountEnvKey(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: 'Not an account variable'
        })
      } else if (!isAccountPath(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: 'Invalid account path' })
      }
    }
  })
)

export const STRUCTURED_ACCOUNT_ENV_IGNORED_WARNING =
  'Account selection is not supported for this session type on WSL hosts yet; the chat uses the host default account.'
