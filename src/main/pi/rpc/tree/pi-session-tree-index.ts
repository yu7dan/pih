import { extractString } from '../../../../shared/text/trimmed-string'
import {
  PiSessionTreeNormalizer,
  type PiSessionHeader,
  type PiSessionVersion
} from './pi-session-tree-parser'
import {
  summarizePiSessionEntry,
  type PiSessionEntrySummary,
  type PiSessionTreePreview
} from './pi-session-tree-entry-summary'
import type { TranscriptMessage } from '../../../ai-vault/transcripts/session-transcript-consumers'

export type PiSessionTreeSummary = {
  version: PiSessionVersion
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

export type PiSessionTreeIndexResult = {
  summary: PiSessionTreeSummary
  title: string | null
  fallbackTitle: string | null
  firstUserPrompt: string | null
  previews: PiSessionTreePreview[]
  transcript: TranscriptMessage[]
  cwd: string | null
  sessionId: string | null
}

/** Compact tree fold shared by the scanner: active-branch view plus whole-file totals. */
export class PiSessionTreeIndexFold {
  private readonly normalizer = new PiSessionTreeNormalizer()
  private readonly entries: PiSessionEntrySummary[] = []
  private title: string | null = null
  private cwd: string | null = null
  private sessionId: string | null = null

  constructor(private readonly messagesActive: boolean) {}

  consume(record: Record<string, unknown>): void {
    const result = this.normalizer.consume(record)
    if (result.kind === 'header') {
      this.foldHeader(result.header, record)
      return
    }
    if (result.kind !== 'entry' || result.duplicate) {
      return
    }
    if (record.type === 'session_info') {
      const name = extractString(record.name)
      this.title = name ?? null
      return
    }
    this.entries.push(summarizePiSessionEntry(result.entry, this.messagesActive))
  }

  private foldHeader(header: PiSessionHeader, record: Record<string, unknown>): void {
    const cwd = extractString(record.cwd)
    if (cwd) {
      this.cwd = cwd
    }
    const sessionId = extractString(record.id)
    if (sessionId) {
      this.sessionId = sessionId
    }
    if (header.title) {
      this.title = header.title
    }
  }

  clone(): PiSessionTreeIndexFold {
    const copy = new PiSessionTreeIndexFold(this.messagesActive)
    Object.assign(copy, {
      normalizer: this.normalizer.clone(),
      entries: [...this.entries],
      title: this.title,
      cwd: this.cwd,
      sessionId: this.sessionId
    })
    return copy
  }

  finalize(): PiSessionTreeIndexResult {
    const stats = this.normalizer.stats()
    const activeIds = this.normalizer.activeBranchIds()
    const byId = new Map(this.entries.map((entry) => [entry.id, entry]))
    const active = activeIds
      .map((id) => byId.get(id))
      .filter((entry): entry is PiSessionEntrySummary => entry !== undefined)
    const raw = summarizeEntries(this.entries)
    const activeSummary = summarizeEntries(active)
    let model: string | null = null
    let thinkingLevel: string | null = null
    let latestCompactionBoundary: string | null = null
    for (const entry of active) {
      if (entry.model) {
        model = entry.model
      }
      if (entry.thinkingLevel) {
        thinkingLevel = entry.thinkingLevel
      }
      if (entry.compaction) {
        latestCompactionBoundary = entry.compaction.firstKeptEntryId ?? entry.id
      }
    }
    const firstUser = active.find((entry) => entry.message && entry.titleText)
    const firstPrompt = active.find((entry) => entry.fullFirstPrompt)
    return {
      summary: {
        version: this.normalizer.version,
        leafId: this.normalizer.lastEntryIdOf(),
        entryCount: stats.entryCount,
        activeEntryCount: stats.activeEntryCount,
        rootCount: stats.rootCount,
        branchCount: stats.branchCount,
        branchingEntryCount: stats.branchingEntryCount,
        orphanedEntryCount: stats.orphanedEntryCount,
        rawMessageCount: raw.messages,
        activeMessageCount: activeSummary.messages,
        rawTokens: raw.tokens,
        activeTokens: activeSummary.tokens,
        rawCostUsd: raw.costUsd,
        activeCostUsd: activeSummary.costUsd,
        model,
        thinkingLevel,
        sessionName: this.title,
        compactionCount: raw.compactions,
        branchSummaryCount: raw.branchSummaries,
        contextEditCount: raw.contextEdits,
        customEntryCount: raw.customEntries,
        customMessageCount: raw.customMessages,
        usageEntryCount: raw.usageEntries,
        systemMessageCount: raw.systemMessages,
        activeCompactionCount: activeSummary.compactions,
        activeBranchSummaryCount: activeSummary.branchSummaries,
        activeCompactionBoundaryId: latestCompactionBoundary
      },
      title: this.title,
      fallbackTitle: firstUser?.titleText ?? null,
      firstUserPrompt: firstPrompt?.fullFirstPrompt ?? null,
      previews: active.flatMap((entry) => (entry.preview ? [entry.preview] : [])),
      transcript: active.flatMap((entry) => entry.transcript ?? []),
      cwd: this.cwd,
      sessionId: this.sessionId
    }
  }
}

function summarizeEntries(entries: readonly PiSessionEntrySummary[]) {
  const totals = {
    messages: 0,
    tokens: 0,
    costUsd: 0,
    compactions: 0,
    branchSummaries: 0,
    contextEdits: 0,
    customEntries: 0,
    customMessages: 0,
    usageEntries: 0,
    systemMessages: 0
  }
  for (const entry of entries) {
    if (entry.message) {
      totals.messages++
    }
    if (entry.compaction) {
      totals.compactions++
    }
    if (entry.branchSummary) {
      totals.branchSummaries++
    }
    if (entry.contextEdit) {
      totals.contextEdits++
    }
    if (entry.custom) {
      totals.customEntries++
    }
    if (entry.customMessage) {
      totals.customMessages++
    }
    if (entry.usage) {
      totals.usageEntries++
    }
    if (entry.systemMessage) {
      totals.systemMessages++
    }
    totals.tokens += entry.tokens
    totals.costUsd += entry.costUsd
  }
  return totals
}
