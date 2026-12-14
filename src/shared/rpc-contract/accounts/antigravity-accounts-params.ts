import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

export const AntigravityAccountTargetParams = lazyZodSchema(() =>
  z
    .object({
      runtime: z.enum(['host', 'wsl']),
      wslDistro: z.string().min(1).max(255).nullable().optional()
    })
    .strict()
)

export const AntigravityAccountMutationParams = lazyZodSchema(() =>
  z
    .object({
      target: AntigravityAccountTargetParams,
      accountId: z.string().min(1).max(128)
    })
    .strict()
)

export const AntigravityAccountReorderParams = lazyZodSchema(() =>
  z.strictObject({
    target: AntigravityAccountTargetParams,
    accountIds: z.array(z.string().min(1).max(128)).max(4096)
  })
)

// Blank clears the name; the service enforces the length limit with a readable error.
export const AntigravityAccountRenameParams = lazyZodSchema(() =>
  z.strictObject({
    target: AntigravityAccountTargetParams,
    accountId: z.string().min(1).max(128),
    displayName: z.string().nullable()
  })
)

export const AntigravityAccountSelectParams = lazyZodSchema(() =>
  z
    .object({
      target: AntigravityAccountTargetParams,
      accountId: z.string().min(1).max(128),
      // The switching window restarts its own terminals; the host only lists them.
      movesRunningSessions: z.literal(true).optional(),
      // The switching client's choice for the host's running terminals.
      runningSessions: z.enum(['ask', 'restart', 'keep']).optional(),
      // Answers the Ask an earlier switch to this account left open; never switches accounts itself.
      answersAsk: z.literal(true).optional()
    })
    .strict()
)

export const AntigravityUnheldTerminalsParams = lazyZodSchema(() =>
  z
    .object({
      previousAccountId: z.string().min(1).max(128).nullable(),
      accountId: z.string().min(1).max(128),
      ptyIds: z.array(z.string().min(1).max(512)).max(4096),
      runningSessions: z.enum(['ask', 'restart', 'keep'])
    })
    .strict()
)

export const AntigravityChatSignInStartParams = lazyZodSchema(() =>
  z.strictObject({
    intent: z.enum(['signIn', 'changeAccount']).optional()
  })
)

export const AntigravityChatSignInFlowParams = lazyZodSchema(() =>
  z.strictObject({
    flowId: z.string().min(1).max(64)
  })
)

/** Ends one `accounts.antigravityLoginSubscribe` stream on a shared connection, by its request id. */
export const AntigravityLoginUnsubscribeParams = lazyZodSchema(() =>
  z.strictObject({
    subscriptionId: z.string().min(1).max(256)
  })
)

export const AntigravityChatSignInCompleteParams = lazyZodSchema(() =>
  z.strictObject({
    flowId: z.string().min(1).max(64),
    callbackUrl: z.string().min(1).max(16_384)
  })
)

export const AntigravityChatApiKeySaveParams = lazyZodSchema(() =>
  z.strictObject({
    apiKey: z.string().trim().min(1).max(512)
  })
)

/** Where the chat's Gemini API key comes from; neither ever carries the key itself. */
export type AntigravityChatApiKeyStatus = { saved: boolean; inEnvironment: boolean }

/** Credentials the host's Antigravity chat could use, as flags and labels; never a secret. */
export type AntigravityChatAuthDetection = {
  method: string | null
  googleSignIn: { personal: boolean; business: boolean }
  apiKey: { available: boolean; source: 'saved' | 'environment' | null }
  adc: { available: boolean; project: string | null }
  gateway?: { available: boolean }
  liveChats: number
  agyVersion?: string | null
  agySignedOut?: boolean
}
