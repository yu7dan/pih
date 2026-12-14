import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

export type AiVaultPiSessionTreeSummary = {
  version: 1 | 2 | 3
  leafId: string | null
  entryCount: number
  activeEntryCount: number
  rootCount: number
  branchCount: number
  branchingEntryCount: number
  orphanedEntryCount: number
  rawMessageCount: number
  activeMessageCount: number
  rawTokens: number
  activeTokens: number
  rawCostUsd: number
  activeCostUsd: number
  model: string | null
  thinkingLevel: string | null
  sessionName: string | null
  compactionCount: number
  branchSummaryCount: number
  contextEditCount: number
  customEntryCount: number
  customMessageCount: number
  usageEntryCount: number
  systemMessageCount: number
  activeCompactionCount: number
  activeBranchSummaryCount: number
  activeCompactionBoundaryId: string | null
}

export const AiVaultPiSessionTreeSummarySchema = lazyZodSchema(() =>
  z.looseObject({
    version: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    leafId: z.string().min(1).nullable(),
    entryCount: z.number(),
    activeEntryCount: z.number(),
    rootCount: z.number(),
    branchCount: z.number(),
    branchingEntryCount: z.number(),
    orphanedEntryCount: z.number(),
    rawMessageCount: z.number(),
    activeMessageCount: z.number(),
    rawTokens: z.number(),
    activeTokens: z.number(),
    rawCostUsd: z.number(),
    activeCostUsd: z.number(),
    model: z.string().nullable(),
    thinkingLevel: z.string().nullable(),
    sessionName: z.string().nullable(),
    compactionCount: z.number(),
    branchSummaryCount: z.number(),
    contextEditCount: z.number(),
    customEntryCount: z.number(),
    customMessageCount: z.number(),
    usageEntryCount: z.number(),
    systemMessageCount: z.number(),
    activeCompactionCount: z.number(),
    activeBranchSummaryCount: z.number(),
    activeCompactionBoundaryId: z.string().nullable()
  })
)
