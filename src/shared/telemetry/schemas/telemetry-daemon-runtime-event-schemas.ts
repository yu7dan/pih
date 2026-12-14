// TEMP(wave2-integration): bridge shim for Track 2A non-Pi files — delete during Wave 2 merge
import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

export const codexServerLaunchedSchema = lazyZodSchema(() =>
  z
    .object({
      mode: z.enum(['shared', 'dedicated', 'fallback']),
      reason: z
        .enum([
          'custom_command',
          'windows',
          'tool_front',
          'app_bound',
          'own_run_kept',
          'uncontained'
        ])
        .optional()
    })
    .strict()
)

export const codexSharedServerProblemSchema = lazyZodSchema(() =>
  z
    .object({
      reason: z.enum([
        'join_failed',
        'crashed',
        'hang_retired',
        'stop_unproven',
        'system_home_refused'
      ])
    })
    .strict()
)
