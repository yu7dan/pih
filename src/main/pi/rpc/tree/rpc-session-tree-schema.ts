import { z } from 'zod'
import { lazyZodSchema } from '../../../../shared/schema/lazy-zod-schema'

export type PiRpcRequestOptions = {
  /** Negotiated Pi CLI version; absent assumes the base RPC minimum. */
  version?: string | null
  timeoutMs?: number
}

export type PiRpcTreeErrorReason = 'unsupported' | 'invalid' | 'unavailable' | 'not-live'

export type PiRpcTreeResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: PiRpcTreeErrorReason; message?: string }

const piRpcSessionEntrySchema = z.looseObject({
  id: z.string().min(1),
  parentId: z.string().min(1).nullable().optional(),
  type: z.string()
})
export type PiRpcSessionEntry = z.infer<typeof piRpcSessionEntrySchema> & {
  parentId: string | null
}

export const piRpcEntriesAnswerSchema = lazyZodSchema(() =>
  z.looseObject({
    entries: z.array(piRpcSessionEntrySchema),
    leafId: z.string().min(1).nullable().optional()
  })
)
export type PiRpcEntriesAnswer = {
  entries: PiRpcSessionEntry[]
  leafId: string | null
}
export type PiRpcEntriesAnswerRaw = z.infer<typeof piRpcEntriesAnswerSchema>

export function parsePiRpcEntriesAnswer(raw: unknown): PiRpcEntriesAnswer | null {
  const parsed = piRpcEntriesAnswerSchema.safeParse(raw)
  if (!parsed.success) {
    return null
  }
  return {
    entries: parsed.data.entries.map((entry) => ({
      ...entry,
      parentId: entry.parentId ?? null
    })),
    leafId: parsed.data.leafId ?? null
  }
}

const piRpcTreeEntrySchema = z.looseObject({
  id: z.string().min(1),
  parentId: z.string().min(1).nullable().optional(),
  type: z.string()
})
export type PiRpcTreeEntry = z.infer<typeof piRpcTreeEntrySchema> & { parentId: string | null }
export type PiRpcTreeNode = {
  entry: PiRpcTreeEntry
  children: PiRpcTreeNode[]
  label?: string
  labelTimestamp?: string
}
export type PiRpcTreeAnswer = { tree: PiRpcTreeNode[]; leafId: string | null }

const piRpcTreeAnswerSchema = lazyZodSchema(() =>
  z.looseObject({
    tree: z.array(z.unknown()),
    leafId: z.string().min(1).nullable().optional()
  })
)

const MAX_TREE_NODES = 200_000

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function parsePiRpcTreeAnswer(raw: unknown): PiRpcTreeAnswer | null {
  const parsed = piRpcTreeAnswerSchema.safeParse(raw)
  if (!parsed.success) {
    return null
  }
  const tree: PiRpcTreeNode[] = []
  try {
    parseTreeNodes(parsed.data.tree, tree, { left: MAX_TREE_NODES })
  } catch {
    return null
  }
  return { tree, leafId: parsed.data.leafId ?? null }
}

function parseTreeNodes(
  rawNodes: readonly unknown[],
  target: PiRpcTreeNode[],
  budget: { left: number }
): void {
  const stack: { raw: unknown; children: PiRpcTreeNode[] }[] = []
  for (let index = rawNodes.length - 1; index >= 0; index--) {
    stack.push({ raw: rawNodes[index], children: target })
  }
  while (stack.length > 0) {
    if (budget.left <= 0) {
      throw new Error('Pi session tree exceeds node budget')
    }
    const current = stack.pop()!
    const record = asObject(current.raw)
    if (!record) {
      continue
    }
    const parsedEntry = piRpcTreeEntrySchema.safeParse(record.entry)
    if (!parsedEntry.success) {
      continue
    }
    const node: PiRpcTreeNode = {
      entry: { ...parsedEntry.data, parentId: parsedEntry.data.parentId ?? null },
      children: []
    }
    if (typeof record.label === 'string') {
      node.label = record.label
    }
    if (typeof record.labelTimestamp === 'string') {
      node.labelTimestamp = record.labelTimestamp
    }
    budget.left -= 1
    current.children.push(node)
    const rawChildren = Array.isArray(record.children) ? record.children : []
    for (let index = rawChildren.length - 1; index >= 0; index--) {
      stack.push({ raw: rawChildren[index], children: node.children })
    }
  }
}

const piRpcForkMessagesSchema = lazyZodSchema(() =>
  z.looseObject({
    messages: z.array(
      z.looseObject({
        entryId: z.string().min(1),
        text: z.string().optional()
      })
    )
  })
)
export type PiRpcForkMessage = { entryId: string; text: string }

export function parsePiRpcForkMessagesAnswer(raw: unknown): PiRpcForkMessage[] | null {
  const parsed = piRpcForkMessagesSchema.safeParse(raw)
  if (!parsed.success) {
    return null
  }
  return parsed.data.messages.map((message) => ({
    entryId: message.entryId,
    text: message.text ?? ''
  }))
}

const piRpcForkAnswerSchema = lazyZodSchema(() =>
  z.looseObject({
    cancelled: z.boolean().optional(),
    text: z.string().optional()
  })
)
export type PiRpcForkAnswer = { cancelled: boolean; text: string | null }

export function parsePiRpcForkAnswer(raw: unknown): PiRpcForkAnswer | null {
  const parsed = piRpcForkAnswerSchema.safeParse(raw ?? {})
  if (!parsed.success) {
    return null
  }
  const cancelled = parsed.data.cancelled === true
  return { cancelled, text: cancelled ? null : (parsed.data.text ?? null) }
}

const piRpcCancelledAnswerSchema = lazyZodSchema(() =>
  z.looseObject({
    cancelled: z.boolean().optional()
  })
)
export type PiRpcCancelledAnswer = { cancelled: boolean }

export function parsePiRpcCancelledAnswer(raw: unknown): PiRpcCancelledAnswer | null {
  const parsed = piRpcCancelledAnswerSchema.safeParse(raw ?? {})
  return parsed.success ? { cancelled: parsed.data.cancelled === true } : null
}

const piRpcExportHtmlAnswerSchema = lazyZodSchema(() =>
  z.looseObject({
    path: z.string().min(1)
  })
)
export type PiRpcExportHtmlAnswer = { path: string }

export function parsePiRpcExportHtmlAnswer(raw: unknown): PiRpcExportHtmlAnswer | null {
  const parsed = piRpcExportHtmlAnswerSchema.safeParse(raw)
  return parsed.success ? { path: parsed.data.path } : null
}
