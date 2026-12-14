import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import {
  PiSessionTreeNormalizer,
  parsePiSessionJsonLine,
  type PiSessionHeader,
  type PiSessionTreeEntry,
  type PiSessionVersion
} from './pi-session-tree-parser'

export type PiSessionTreeNode = {
  entry: PiSessionTreeEntry
  children: PiSessionTreeNode[]
}

export type PiSessionTreeStats = {
  entryCount: number
  activeEntryCount: number
  rootCount: number
  branchCount: number
  branchingEntryCount: number
  orphanedEntryCount: number
}

export type PiSessionTreeDocument = {
  header: PiSessionHeader | null
  version: PiSessionVersion
  entries: PiSessionTreeEntry[]
  roots: PiSessionTreeNode[]
  leafId: string | null
  activeBranch: PiSessionTreeEntry[]
  stats: PiSessionTreeStats
}

export function buildPiSessionTreeDocument(
  records: Iterable<Record<string, unknown>>
): PiSessionTreeDocument {
  const normalizer = new PiSessionTreeNormalizer()
  const entries: PiSessionTreeEntry[] = []
  for (const record of records) {
    const result = normalizer.consume(record)
    if (result.kind === 'entry' && !result.duplicate) {
      entries.push(result.entry)
    }
  }
  const nodes = new Map<string, PiSessionTreeNode>()
  const roots: PiSessionTreeNode[] = []
  for (const entry of entries) {
    const node: PiSessionTreeNode = { entry, children: [] }
    nodes.set(entry.id, node)
    const parent = entry.parentId === null ? undefined : nodes.get(entry.parentId)
    if (parent) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  const activeBranch = normalizer
    .activeBranchRefs()
    .map((ref) => byId.get(ref.id))
    .filter((entry): entry is PiSessionTreeEntry => entry !== undefined)
  return {
    header: normalizer.header,
    version: normalizer.version,
    entries,
    roots,
    leafId: normalizer.lastEntryIdOf(),
    activeBranch,
    stats: normalizer.stats()
  }
}

export function buildPiSessionTreeDocumentFromLines(
  lines: Iterable<string>
): PiSessionTreeDocument {
  const records: Record<string, unknown>[] = []
  for (const line of lines) {
    const record = parsePiSessionJsonLine(line)
    if (record) {
      records.push(record)
    }
  }
  return buildPiSessionTreeDocument(records)
}

export async function readPiSessionTreeDocument(filePath: string): Promise<PiSessionTreeDocument> {
  const input = createReadStream(filePath, { encoding: 'utf8' })
  const lines = createInterface({ input, crlfDelay: Infinity })
  const records: Record<string, unknown>[] = []
  try {
    for await (const line of lines) {
      const record = parsePiSessionJsonLine(line)
      if (record) {
        records.push(record)
      }
    }
  } finally {
    lines.close()
    input.destroy()
  }
  return buildPiSessionTreeDocument(records)
}
