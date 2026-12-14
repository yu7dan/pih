import type { PiRpcTreeEntry, SessionTreeEntryKind } from './session-tree-types'

type UnknownRecord = Record<string, unknown>

export function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null
}

export function stringField(record: UnknownRecord | null, key: string): string | null {
  const value = record?.[key]
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

export function numberField(record: UnknownRecord | null, key: string): number {
  const value = record?.[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** Pi labels are free text; whitespace-only clears the label. */
export function normalizeTreeLabel(label: string | null | undefined): string | null {
  if (typeof label !== 'string') {
    return null
  }
  const trimmed = label.trim()
  return trimmed.length > 0 ? trimmed : null
}

function contentText(content: unknown): string {
  if (typeof content === 'string') {
    return collapseWhitespace(content)
  }
  if (!Array.isArray(content)) {
    return ''
  }
  const parts: string[] = []
  const toolCalls: string[] = []
  for (const raw of content) {
    const block = asRecord(raw)
    if (!block) {
      continue
    }
    const type = stringField(block, 'type')
    if (type === 'text') {
      const text = stringField(block, 'text')
      if (text) {
        parts.push(text)
      }
    } else if (type === 'image') {
      parts.push('[image]')
    } else if (type === 'toolCall' || type === 'tool_call' || type === 'tool_use') {
      const name = stringField(block, 'name') ?? stringField(block, 'toolName')
      if (name) {
        toolCalls.push(name)
      }
    }
  }
  if (parts.length > 0) {
    return collapseWhitespace(parts.join(' '))
  }
  return toolCalls.length > 0
    ? collapseWhitespace(toolCalls.map((name) => `${name}()`).join(' '))
    : ''
}

function usageTotals(usage: unknown): { tokens: number; costUsd: number } {
  const record = asRecord(usage)
  if (!record) {
    return { tokens: 0, costUsd: 0 }
  }
  const totalTokens = numberField(record, 'totalTokens')
  const tokens =
    totalTokens > 0
      ? totalTokens
      : numberField(record, 'input') +
        numberField(record, 'output') +
        numberField(record, 'cacheRead') +
        numberField(record, 'cacheWrite')
  const cost = asRecord(record.cost)
  const costUsd = numberField(cost, 'total') || numberField(record, 'costUsd')
  return { tokens, costUsd }
}

export function classifyEntryKind(entry: PiRpcTreeEntry): SessionTreeEntryKind {
  const summary = asRecord(entry.summary)
  if (entry.type === 'message') {
    const message = asRecord(entry.message)
    const role = stringField(message, 'role')
    if (role === 'user') {
      return 'user'
    }
    if (role === 'assistant') {
      return 'assistant'
    }
    if (role === 'toolResult' || role === 'tool') {
      return 'tool'
    }
    if (role === 'system') {
      return 'system'
    }
    if (role === 'custom' || role === 'hookMessage') {
      return 'custom'
    }
    if (summary?.systemMessage === true) {
      return 'system'
    }
    return 'other'
  }
  switch (entry.type) {
    case 'model_change':
      return 'model'
    case 'thinking_level_change':
      return 'thinking'
    case 'compaction':
      return 'compaction'
    case 'branch_summary':
      return 'branch-summary'
    case 'custom':
    case 'custom_message':
      return 'custom'
    case 'session_info':
    case 'label':
      return 'info'
    case 'usage':
    case 'context_edit':
      return 'info'
    default:
      return 'other'
  }
}

function summaryPreview(entry: PiRpcTreeEntry): string {
  const summary = asRecord(entry.summary)
  const preview = asRecord(summary?.preview)
  const previewText = stringField(preview, 'text')
  if (previewText) {
    return collapseWhitespace(previewText)
  }
  return stringField(summary, 'titleText') ?? ''
}

export function entryPreview(entry: PiRpcTreeEntry): string {
  const fromSummary = summaryPreview(entry)
  if (fromSummary) {
    return fromSummary
  }
  switch (entry.type) {
    case 'message': {
      const message = asRecord(entry.message)
      const text = contentText(message?.content)
      if (text) {
        return text
      }
      const toolName = stringField(message, 'toolName')
      if (toolName) {
        return toolName
      }
      return stringField(message, 'role') ?? ''
    }
    case 'model_change': {
      const provider = stringField(entry, 'provider')
      const model = stringField(entry, 'modelId') ?? stringField(entry, 'model')
      return [provider, model].filter(Boolean).join(' / ')
    }
    case 'thinking_level_change':
      return stringField(entry, 'thinkingLevel') ?? ''
    case 'compaction':
    case 'branch_summary':
      return collapseWhitespace(stringField(entry, 'summary') ?? '')
    case 'custom': {
      const customType = stringField(entry, 'customType') ?? ''
      const data = collapseWhitespace(stringField(entry, 'data') ?? '')
      return [customType, data].filter(Boolean).join(' ')
    }
    case 'custom_message':
      return contentText(entry.content) || stringField(entry, 'customType') || ''
    case 'session_info':
      return stringField(entry, 'name') ?? ''
    case 'usage': {
      const { tokens, costUsd } = usageTotals(entry.usage)
      const parts: string[] = []
      if (tokens > 0) {
        parts.push(`${tokens} tokens`)
      }
      if (costUsd > 0) {
        parts.push(`$${costUsd.toFixed(4)}`)
      }
      return parts.join(' · ')
    }
    default:
      return stringField(entry, 'summary') ?? stringField(entry, 'name') ?? ''
  }
}

export function entryModel(entry: PiRpcTreeEntry): string | null {
  const summary = asRecord(entry.summary)
  const message = asRecord(entry.message)
  return (
    stringField(summary, 'model') ??
    stringField(entry, 'modelId') ??
    stringField(entry, 'model') ??
    stringField(message, 'model')
  )
}

export function entryThinkingLevel(entry: PiRpcTreeEntry): string | null {
  const summary = asRecord(entry.summary)
  return stringField(summary, 'thinkingLevel') ?? stringField(entry, 'thinkingLevel')
}

export function entryTotals(entry: PiRpcTreeEntry): { tokens: number; costUsd: number } {
  const summary = asRecord(entry.summary)
  const summaryTokens = numberField(summary, 'tokens')
  const summaryCost = numberField(summary, 'costUsd')
  if (summaryTokens > 0 || summaryCost > 0) {
    return { tokens: summaryTokens, costUsd: summaryCost }
  }
  return usageTotals(entry.usage)
}
