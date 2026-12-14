import { extractString } from '../../../../shared/text/trimmed-string'
import { asRecord } from '../../../ai-vault/parsing/session-record-fields'
import { usageCostTotal, tokenTotal } from '../../../ai-vault/parsing/session-scanner-token-values'
import {
  extractMessageText,
  extractPreviewContentText
} from '../../../ai-vault/parsing/session-scanner-text-normalization'
import {
  extractFullFirstUserPromptText,
  shouldCaptureFullFirstUserPrompt
} from '../../../ai-vault/prompts/session-scanner-first-user-prompt'
import type { TranscriptMessage } from '../../../ai-vault/transcripts/session-transcript-consumers'
import { transcriptMessagesFromContent } from '../../../ai-vault/transcripts/session-transcript-message-content'
import type { PiSessionTreeEntry } from './pi-session-tree-parser'

export type PiSessionTreePreview = {
  role: 'user' | 'assistant' | 'system'
  text: string
  timestamp: string | null
}

export type PiSessionEntrySummary = {
  id: string
  parentId: string | null
  tokens: number
  costUsd: number
  message?: true
  preview?: PiSessionTreePreview
  titleText?: string | null
  fullFirstPrompt?: string | null
  model?: string | null
  thinkingLevel?: string | null
  transcript?: TranscriptMessage[]
  compaction?: { firstKeptEntryId: string | null }
  branchSummary?: true
  contextEdit?: true
  custom?: true
  customMessage?: true
  usage?: true
  systemMessage?: true
}

function previewOf(
  role: PiSessionTreePreview['role'],
  content: unknown,
  timestamp: string | null,
  sourceRole?: string
): PiSessionTreePreview | undefined {
  const text = extractPreviewContentText(content, sourceRole)
  return text ? { role, text, timestamp } : undefined
}

function usageFields(usage: unknown): Pick<PiSessionEntrySummary, 'tokens' | 'costUsd'> {
  return { tokens: tokenTotal(usage), costUsd: usageCostTotal(usage) }
}

/** Compact per-entry summary so abandoned branches stay out of active scans without retaining raw payloads. */
export function summarizePiSessionEntry(
  entry: PiSessionTreeEntry,
  messagesActive: boolean
): PiSessionEntrySummary {
  const record = entry.record
  const base: PiSessionEntrySummary = {
    id: entry.id,
    parentId: entry.parentId,
    tokens: 0,
    costUsd: 0
  }
  switch (entry.type) {
    case 'message': {
      const message = asRecord(record.message)
      const role = extractString(message?.role)
      if (role === 'system') {
        return { ...base, systemMessage: true }
      }
      if (role === 'user' || role === 'assistant') {
        const preview = previewOf(role, message?.content, entry.timestamp, role)
        const summary: PiSessionEntrySummary = {
          ...base,
          message: true,
          ...(preview ? { preview } : {}),
          ...(messagesActive
            ? { transcript: transcriptMessagesFromContent(role, message?.content, entry.timestamp) }
            : {})
        }
        if (role === 'user') {
          summary.titleText = extractMessageText(message)
          if (shouldCaptureFullFirstUserPrompt()) {
            summary.fullFirstPrompt = extractFullFirstUserPromptText(message?.content)
          }
        } else {
          summary.model = extractString(message?.model)
          Object.assign(summary, usageFields(message?.usage))
        }
        return summary
      }
      if ((role === 'custom' || role === 'hookMessage') && message?.display === true) {
        const preview = previewOf('system', message.content, entry.timestamp)
        return { ...base, customMessage: true, ...(preview ? { preview } : {}) }
      }
      return base
    }
    case 'model_change':
      return { ...base, model: extractString(record.modelId) ?? extractString(record.model) }
    case 'thinking_level_change':
      return { ...base, thinkingLevel: extractString(record.thinkingLevel) }
    case 'compaction':
      return {
        ...base,
        ...usageFields(record.usage),
        compaction: { firstKeptEntryId: entry.firstKeptEntryId }
      }
    case 'branch_summary':
      return { ...base, ...usageFields(record.usage), branchSummary: true }
    case 'context_edit':
      return { ...base, contextEdit: true }
    case 'usage':
      return { ...base, ...usageFields(record.usage), usage: true }
    case 'custom':
      return { ...base, custom: true }
    case 'custom_message': {
      const preview =
        record.display === true ? previewOf('system', record.content, entry.timestamp) : undefined
      return { ...base, customMessage: true, ...(preview ? { preview } : {}) }
    }
    default:
      return base
  }
}
