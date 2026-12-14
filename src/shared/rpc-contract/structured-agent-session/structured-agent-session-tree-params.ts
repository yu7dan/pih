import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { SessionId } from './structured-agent-session-identifiers'

export const StructuredAgentSessionTreeParams = lazyZodSchema(() =>
  z.discriminatedUnion('action', [
    z.object({ action: z.literal('state'), sessionId: SessionId }).strict(),
    z
      .object({
        action: z.literal('entries'),
        sessionId: SessionId,
        since: z.string().min(1).max(512).nullable().optional()
      })
      .strict(),
    z.object({ action: z.literal('forkMessages'), sessionId: SessionId }).strict(),
    z
      .object({
        action: z.literal('fork'),
        sessionId: SessionId,
        entryId: z.string().min(1).max(512)
      })
      .strict(),
    z.object({ action: z.literal('clone'), sessionId: SessionId }).strict(),
    z
      .object({
        action: z.literal('switchSession'),
        sessionId: SessionId,
        sessionPath: z.string().min(1).max(32_768)
      })
      .strict(),
    z
      .object({
        action: z.literal('newSession'),
        sessionId: SessionId,
        parentSession: z.string().min(1).max(32_768).optional()
      })
      .strict(),
    z
      .object({
        action: z.literal('exportHtml'),
        sessionId: SessionId,
        outputPath: z.string().min(1).max(32_768).optional()
      })
      .strict(),
    z
      .object({
        action: z.literal('setSessionName'),
        sessionId: SessionId,
        name: z.string().max(4096)
      })
      .strict()
  ])
)
export type StructuredAgentSessionTreeParams = z.output<typeof StructuredAgentSessionTreeParams>

export type StructuredAgentSessionTreeEntry = {
  id: string
  parentId: string | null
  type: string
  [key: string]: unknown
}
export type StructuredAgentSessionTreeNode = {
  entry: StructuredAgentSessionTreeEntry
  children: StructuredAgentSessionTreeNode[]
  label?: string
  labelTimestamp?: string
}
export type StructuredAgentSessionTreeStats = {
  entryCount: number
  activeEntryCount: number
  rootCount: number
  branchCount: number
  branchingNodeCount: number
}
export type StructuredAgentSessionTreeState = {
  tree: StructuredAgentSessionTreeNode[]
  leafId: string | null
  activeBranch: StructuredAgentSessionTreeEntry[]
  stats: StructuredAgentSessionTreeStats
}
export type StructuredAgentSessionTreeEntriesAnswer = {
  entries: StructuredAgentSessionTreeEntry[]
  leafId: string | null
}
export type StructuredAgentSessionTreeForkMessage = { entryId: string; text: string }
export type StructuredAgentSessionTreeForkAnswer = { cancelled: boolean; text: string | null }
export type StructuredAgentSessionTreeCancelledAnswer = { cancelled: boolean }
export type StructuredAgentSessionTreeExportAnswer = { path: string }
export type StructuredAgentSessionTreeNameAnswer = { name: string }

export type StructuredAgentSessionTreeFailure = {
  ok: false
  reason: 'unsupported' | 'invalid' | 'unavailable' | 'not-live'
  message?: string
}
export type StructuredAgentSessionTreeResult =
  | { ok: true; action: 'state'; value: StructuredAgentSessionTreeState }
  | { ok: true; action: 'entries'; value: StructuredAgentSessionTreeEntriesAnswer }
  | { ok: true; action: 'forkMessages'; value: StructuredAgentSessionTreeForkMessage[] }
  | { ok: true; action: 'fork'; value: StructuredAgentSessionTreeForkAnswer }
  | { ok: true; action: 'clone'; value: StructuredAgentSessionTreeCancelledAnswer }
  | { ok: true; action: 'switchSession'; value: StructuredAgentSessionTreeCancelledAnswer }
  | { ok: true; action: 'newSession'; value: StructuredAgentSessionTreeCancelledAnswer }
  | { ok: true; action: 'exportHtml'; value: StructuredAgentSessionTreeExportAnswer }
  | { ok: true; action: 'setSessionName'; value: StructuredAgentSessionTreeNameAnswer }
  | StructuredAgentSessionTreeFailure
