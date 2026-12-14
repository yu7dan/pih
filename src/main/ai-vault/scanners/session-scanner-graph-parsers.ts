import {
  remoteSessionContentLines,
  type RemoteSessionContent
} from '../transcripts/remote-session-content-lines'
import { openTranscriptReadStream } from '../../native-chat/transcript-filesystem/wsl-transcript-fs-access'
import { createInterface } from 'node:readline'
import type { AiVaultSession } from '../../../shared/ai-vault/contracts/ai-vault-types'
import type { ExecutionHostId } from '../../../shared/execution-host/execution-host'
import type {
  FileWithMtime,
  ResumableSessionParseState,
  SessionAccumulator
} from '../session-scanner-types'
import type { TranscriptMessageSink } from '../transcripts/session-transcript-consumers'
import {
  accumulatorSessionIdentity,
  cloneSessionAccumulator,
  createAccumulator,
  finalizeSession,
  sessionIdFromFileName,
  updateTimeline
} from '../parsing/session-scanner-accumulator'
import { addSessionContent } from '../parsing/session-scanner-messages'
import { asRecord } from '../parsing/session-record-fields'
import { extractString } from '../../../shared/text/trimmed-string'
import { parseJsonObject } from '../parsing/session-json-object'
import { extractMessageText } from '../parsing/session-scanner-text-normalization'
import { tokenTotal } from '../parsing/session-scanner-token-values'

type ParserSessionOptions = {
  executionHostId?: ExecutionHostId
  executionHostPlatform?: NodeJS.Platform | null
}

export type MessageGraphAgent = 'pi'

type PiTranscriptTitle = { title: string }

function foldPiTranscriptTitle(
  current: PiTranscriptTitle | null,
  record: Record<string, unknown>
): PiTranscriptTitle | null {
  if (record.type === 'session_info') {
    const name = extractString(record.name)
    return name ? { title: name } : null
  }
  if (record.type === 'session') {
    const title = extractString(record.title)
    if (title) {
      return { title }
    }
  }
  return current
}

export async function parseMessageGraphSessionFile(
  agent: MessageGraphAgent,
  file: FileWithMtime,
  platform: NodeJS.Platform = process.platform,
  messages?: TranscriptMessageSink
): Promise<AiVaultSession | null> {
  const input = openTranscriptReadStream(file.path, { encoding: 'utf-8' }, 'scan')
  const lines = createInterface({ input, crlfDelay: Infinity })
  try {
    return await parseMessageGraphSessionLines({ agent, file, lines, platform, messages })
  } finally {
    lines.close()
    input.destroy()
  }
}

export async function parseMessageGraphSessionContent(
  agent: MessageGraphAgent,
  file: FileWithMtime,
  content: RemoteSessionContent,
  platform: NodeJS.Platform = process.platform,
  options: ParserSessionOptions = {},
  signal?: AbortSignal
): Promise<AiVaultSession | null> {
  return parseMessageGraphSessionLines({
    agent,
    file,
    lines: remoteSessionContentLines(content, signal),
    platform,
    options
  })
}

type MessageGraphParseState = {
  accumulator: SessionAccumulator
  persistedTitle: PiTranscriptTitle | null
}

function consumeMessageGraphRecordLine(state: MessageGraphParseState, line: string): void {
  const { accumulator } = state
  const record = parseJsonObject(line)
  if (!record) {
    return
  }
  updateTimeline(accumulator, extractString(record.timestamp))
  state.persistedTitle = foldPiTranscriptTitle(state.persistedTitle, record)
  accumulator.title = state.persistedTitle?.title ?? null
  if (record.type === 'session') {
    const sessionId = extractString(record.id)
    if (sessionId) {
      accumulator.sessionId = sessionId
    }
    accumulator.cwd = extractString(record.cwd) ?? accumulator.cwd
    return
  }
  if (record.type === 'model_change') {
    accumulator.model =
      extractString(record.modelId) ?? extractString(record.model) ?? accumulator.model
    return
  }
  if (record.type !== 'message') {
    return
  }
  const message = asRecord(record.message)
  const role = extractString(message?.role)
  if (role === 'user' || role === 'assistant') {
    accumulator.messageCount++
    if (role === 'user') {
      accumulator.fallbackTitle ??= extractMessageText(message)
    } else {
      accumulator.model = extractString(message?.model) ?? accumulator.model
      accumulator.totalTokens += tokenTotal(message?.usage)
    }
    addSessionContent(accumulator, role, message?.content, record.timestamp)
  }
}

export function createMessageGraphSessionResumeState(
  agent: MessageGraphAgent,
  file: FileWithMtime,
  messages?: TranscriptMessageSink
): ResumableSessionParseState {
  return createMessageGraphResumeState({
    accumulator: createAccumulator({
      agent,
      file,
      sessionId: sessionIdFromFileName(file.path),
      messages
    }),
    persistedTitle: null
  })
}

function createMessageGraphResumeState(state: MessageGraphParseState): ResumableSessionParseState {
  return {
    consumeLine: (line) => consumeMessageGraphRecordLine(state, line),
    identity: () => accumulatorSessionIdentity(state.accumulator),
    clone: () =>
      createMessageGraphResumeState({
        accumulator: cloneSessionAccumulator(state.accumulator),
        persistedTitle: state.persistedTitle
      }),
    touchFile: (file) => {
      state.accumulator.modifiedAt = file.modifiedAt
    },
    finalize: (platform, options) =>
      finalizeSession(cloneSessionAccumulator(state.accumulator), platform, options)
  }
}

async function parseMessageGraphSessionLines(args: {
  agent: MessageGraphAgent
  file: FileWithMtime
  lines: AsyncIterable<string> | Iterable<string>
  platform: NodeJS.Platform
  options?: ParserSessionOptions
  messages?: TranscriptMessageSink
}): Promise<AiVaultSession | null> {
  const state = createMessageGraphSessionResumeState(args.agent, args.file, args.messages)
  for await (const line of args.lines) {
    state.consumeLine(line)
  }
  return state.finalize(args.platform, args.options)
}
