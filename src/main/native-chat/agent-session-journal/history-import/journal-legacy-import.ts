import type { AdoptedTranscriptSource } from './adopted-transcript-source'
import type { AgentType } from '../../../../shared/agent-status/contracts/agent-status-types'
import type * as ids from '../../../../shared/agent-session/journal/agent-session-journal-identity'
import { resolveSessionFilePath, type ResolveSessionFileOptions } from '../../session-file-resolver'
import { decodeJsonlReplacementItems } from './journal-jsonl-import'
import { LEGACY_IMPORT_BLOCK_LIMITS } from './journal-transcript-import-limits'
import { createPiTranscriptCollector } from './journal-pi-active-branch'
import type { JournalReplacementItem } from '../context-epochs/journal-epoch-replacement'
import type { JournalPayloadLimits } from '../item-lifecycle/journal-payload-bounds'
import type { AgentSessionJournal } from '../journal-store'

export { LEGACY_IMPORT_BLOCK_LIMITS } from './journal-transcript-import-limits'

export type LegacyImportOptions = ResolveSessionFileOptions & {
  filePath?: string
  source?: AdoptedTranscriptSource
  limits?: JournalPayloadLimits
  decodedMessageIdentities?: true
  signal?: AbortSignal
}

export type LegacyImportResult =
  | {
      ok: true
      epoch: string
      cursor: ids.AgentJournalCursor
      imported: number
      replaced: boolean
    }
  | { ok: false; error: string }

type PreparedLegacyImport =
  | { ok: true; items: JournalReplacementItem[]; sourceEmpty: boolean; forkTipItemIds?: string[] }
  | { ok: false; error: string; cause?: unknown }

export async function importLegacyTranscriptIntoJournal(input: {
  journal: AgentSessionJournal
  agent: AgentType
  sessionId: string
  fence: number
  options?: LegacyImportOptions
}): Promise<LegacyImportResult> {
  const prepared = await prepareLegacyTranscriptImport(input)
  if (!prepared.ok) {
    return prepared
  }
  if (prepared.items.length === 0) {
    const current = input.journal.cursor()
    return { ok: true, epoch: current.epoch, cursor: current, imported: 0, replaced: false }
  }
  const { cursor } = await input.journal.write({
    kind: 'epoch-replace',
    reason: 'legacy_import',
    fence: input.fence,
    items: prepared.items
  })
  return { ok: true, epoch: cursor.epoch, cursor, imported: prepared.items.length, replaced: true }
}

export async function prepareLegacyTranscriptImport(input: {
  agent: AgentType
  sessionId: string
  options?: LegacyImportOptions
}): Promise<PreparedLegacyImport> {
  const options = input.options ?? {}
  const limits = options.limits ?? LEGACY_IMPORT_BLOCK_LIMITS
  if (input.agent !== 'pi') {
    return { ok: false, error: `Unsupported agent for journal import: ${input.agent}` }
  }
  const filePath =
    options.filePath ?? (await resolveSessionFilePath(input.agent, input.sessionId, options))
  if (!filePath) {
    return { ok: false, error: `No transcript found for ${input.agent} session ${input.sessionId}` }
  }
  try {
    const { items, sourceEmpty, forkTipItemIds } = await decodeJsonlReplacementItems({
      filePath,
      transcriptAgent: 'omp',
      agent: input.agent,
      sessionId: input.sessionId,
      source: options.source,
      signal: options.signal,
      decodedMessageIdentities: options.decodedMessageIdentities,
      limits,
      createCollector: createPiTranscriptCollector
    })
    return { ok: true, items, sourceEmpty, forkTipItemIds }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err), cause: err }
  }
}
