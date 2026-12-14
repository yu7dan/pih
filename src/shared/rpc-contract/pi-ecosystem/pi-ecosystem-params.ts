import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

const WorkspacePath = z.string().trim().max(4096).nullable().optional()

export const PiEcosystemDiscoverParamsSchema = lazyZodSchema(() =>
  z.object({ workspacePath: WorkspacePath }).strict()
)

export const PiEcosystemOpenFolderParamsSchema = lazyZodSchema(() =>
  z
    .object({
      scope: z.enum(['user', 'project']),
      kind: z.enum(['root', 'skill', 'extension', 'prompt', 'theme']),
      workspacePath: WorkspacePath
    })
    .strict()
)
