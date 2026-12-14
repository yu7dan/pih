export type PiSessionVersion = 1 | 2 | 3

export type PiSessionHeader = {
  version: PiSessionVersion
  id: string | null
  cwd: string | null
  timestamp: string | null
  title: string | null
  parentSession: string | null
  raw: Record<string, unknown>
}

export type PiSessionTreeEntry = {
  id: string
  parentId: string | null
  type: string
  timestamp: string | null
  /** Resolved compaction boundary; v1 stores firstKeptEntryIndex instead. */
  firstKeptEntryId: string | null
  record: Record<string, unknown>
}

export type PiSessionTreeStats = {
  entryCount: number
  activeEntryCount: number
  rootCount: number
  branchCount: number
  branchingEntryCount: number
  orphanedEntryCount: number
}

export type PiSessionTreeEntryRef = Pick<
  PiSessionTreeEntry,
  'id' | 'parentId' | 'type' | 'timestamp'
>

export type PiSessionTreeConsumeResult =
  | { kind: 'header'; header: PiSessionHeader; isFirst: boolean; recordIndex: number }
  | { kind: 'entry'; entry: PiSessionTreeEntry; duplicate: boolean }
  | { kind: 'skip' }

function isSessionHeaderRecord(record: Record<string, unknown>): boolean {
  if (record.type !== 'session') {
    return false
  }
  if (
    record.version !== undefined &&
    (typeof record.version !== 'number' || !Number.isInteger(record.version))
  ) {
    return false
  }
  return (['id', 'cwd', 'timestamp', 'title', 'parentSession'] as const).every(
    (key) => record[key] === undefined || typeof record[key] === 'string'
  )
}

function stringField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]
  return typeof value === 'string' && value.length > 0 ? value : null
}

function trimmedStringField(record: Record<string, unknown>, key: string): string | null {
  const value = stringField(record, key)
  return value === null ? null : value.trim() || null
}

function normalizeVersion(raw: number | undefined): PiSessionVersion {
  if (raw === 2) {
    return 2
  }
  return raw !== undefined && raw >= 3 ? 3 : 1
}

/** Streaming v1/v2/v3 session header + entry tree normalizer shared by RPC and indexers. */
export class PiSessionTreeNormalizer {
  header: PiSessionHeader | null = null
  version: PiSessionVersion = 1
  readonly entries: PiSessionTreeEntryRef[] = []
  private readonly byId = new Map<string, PiSessionTreeEntryRef>()
  private readonly positionById = new Map<string, number>()
  private readonly recordIndexToId = new Map<number, string>()
  private nextRecordIndex = 0
  private lastEntryId: string | null = null

  consume(record: Record<string, unknown>): PiSessionTreeConsumeResult {
    const recordIndex = this.nextRecordIndex++
    if (record.type === 'session') {
      if (!isSessionHeaderRecord(record)) {
        return { kind: 'skip' }
      }
      const header: PiSessionHeader = {
        version: normalizeVersion(typeof record.version === 'number' ? record.version : undefined),
        id: trimmedStringField(record, 'id'),
        cwd: stringField(record, 'cwd'),
        timestamp: stringField(record, 'timestamp'),
        title: trimmedStringField(record, 'title'),
        parentSession: stringField(record, 'parentSession'),
        raw: record
      }
      const isFirst = this.header === null
      if (isFirst) {
        this.header = header
        this.version = header.version
      }
      return { kind: 'header', header, isFirst, recordIndex }
    }
    if (typeof record.type !== 'string' || record.type.length === 0) {
      return { kind: 'skip' }
    }
    const parentId =
      this.version === 1
        ? this.lastEntryId
        : (() => {
            const value = record.parentId
            return typeof value === 'string' && value.length > 0 ? value : null
          })()
    const rawId = stringField(record, 'id')
    const id = this.version === 1 ? `#${recordIndex}` : (rawId ?? `#${recordIndex}`)
    const firstKeptEntryId = this.resolveFirstKeptEntryId(record, recordIndex)
    const entry: PiSessionTreeEntry = {
      id,
      parentId,
      type: record.type,
      timestamp: stringField(record, 'timestamp'),
      firstKeptEntryId,
      record
    }
    const duplicate = this.byId.has(id)
    if (!duplicate) {
      const ref: PiSessionTreeEntryRef = {
        id,
        parentId,
        type: entry.type,
        timestamp: entry.timestamp
      }
      this.positionById.set(id, this.entries.length)
      this.entries.push(ref)
      this.byId.set(id, ref)
      this.lastEntryId = id
    }
    this.recordIndexToId.set(recordIndex, id)
    return { kind: 'entry', entry, duplicate }
  }

  private resolveFirstKeptEntryId(
    record: Record<string, unknown>,
    recordIndex: number
  ): string | null {
    const direct = record.firstKeptEntryId
    if (typeof direct === 'string' && direct.length > 0) {
      return direct
    }
    if (record.type !== 'compaction') {
      return null
    }
    const index = record.firstKeptEntryIndex
    if (typeof index !== 'number' || !Number.isInteger(index)) {
      return null
    }
    // Retain-none compaction stores its own record index as the kept boundary.
    return this.recordIndexToId.get(index) ?? `#${recordIndex}`
  }

  lastEntryIdOf(): string | null {
    return this.lastEntryId
  }

  entryById(id: string): PiSessionTreeEntryRef | undefined {
    return this.byId.get(id)
  }

  /** Valid parents precede their children, so broken or forward chains become roots. */
  isValidParent(parentId: string | null, childPosition: number): boolean {
    if (parentId === null) {
      return false
    }
    const position = this.positionById.get(parentId)
    return position !== undefined && position < childPosition
  }

  activeBranchRefs(leafId: string | null = this.lastEntryId): PiSessionTreeEntryRef[] {
    const path: PiSessionTreeEntryRef[] = []
    const seen = new Set<string>()
    let current = leafId
    while (current !== null && !seen.has(current)) {
      const entry = this.byId.get(current)
      if (!entry) {
        break
      }
      seen.add(current)
      path.push(entry)
      const position = this.positionById.get(current)
      current =
        position !== undefined && this.isValidParent(entry.parentId, position)
          ? entry.parentId
          : null
    }
    return path.toReversed()
  }

  activeBranchIds(leafId: string | null = this.lastEntryId): string[] {
    return this.activeBranchRefs(leafId).map((entry) => entry.id)
  }

  stats(leafId: string | null = this.lastEntryId): PiSessionTreeStats {
    const childCounts = new Map<string, number>()
    let rootCount = 0
    let orphanedEntryCount = 0
    for (const [position, entry] of this.entries.entries()) {
      if (entry.parentId === null) {
        rootCount++
      } else if (this.isValidParent(entry.parentId, position)) {
        childCounts.set(entry.parentId, (childCounts.get(entry.parentId) ?? 0) + 1)
      } else {
        rootCount++
        orphanedEntryCount++
      }
    }
    let branchCount = 0
    let branchingEntryCount = 0
    for (const entry of this.entries) {
      const children = childCounts.get(entry.id) ?? 0
      if (children === 0) {
        branchCount++
      } else if (children > 1) {
        branchingEntryCount++
      }
    }
    return {
      entryCount: this.entries.length,
      activeEntryCount: this.activeBranchRefs(leafId).length,
      rootCount,
      branchCount,
      branchingEntryCount,
      orphanedEntryCount
    }
  }

  clone(): PiSessionTreeNormalizer {
    const copy = new PiSessionTreeNormalizer()
    copy.header = this.header
    copy.version = this.version
    copy.entries.push(...this.entries)
    for (const [id, entry] of this.byId) {
      copy.byId.set(id, entry)
    }
    for (const [id, position] of this.positionById) {
      copy.positionById.set(id, position)
    }
    for (const [index, id] of this.recordIndexToId) {
      copy.recordIndexToId.set(index, id)
    }
    copy.nextRecordIndex = this.nextRecordIndex
    copy.lastEntryId = this.lastEntryId
    return copy
  }
}

export function parsePiSessionJsonLine(line: string): Record<string, unknown> | null {
  if (!line.trim()) {
    return null
  }
  try {
    const value: unknown = JSON.parse(line)
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}
