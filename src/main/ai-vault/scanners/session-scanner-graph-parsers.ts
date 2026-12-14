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
import { addPreviewMessage } from '../parsing/session-scanner-messages'
import { extractString } from '../../../shared/text/trimmed-string'
import { parseJsonObject } from '../parsing/session-json-object'
import {
  PiSessionTreeIndexFold,
  type PiSessionTreeSummary
} from '../../pi/rpc/tree/pi-session-tree-index'

type ParserSessionOptions = {
  executionHostId?: ExecutionHostId
  executionHostPlatform?: NodeJS.Platform | null
}

export type MessageGraphAgent = 'pi'

export type PiAiVaultSession = AiVaultSession & { piTree?: PiSessionTreeSummary }
export type { PiSessionTreeSummary }

export async function parseMessageGraphSessionFile(
  agent: MessageGraphAgent,
  file: FileWithMtime,
  platform: NodeJS.Platform = process.platform,
  messages?: TranscriptMessageSink
): Promise<PiAiVaultSession | null> {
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
): Promise<PiAiVaultSession | null> {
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
  tree: PiSessionTreeIndexFold
}

function consumeMessageGraphRecordLine(state: MessageGraphParseState, line: string): void {
  const { accumulator } = state
  const record = parseJsonObject(line)
  if (!record) {
    return
  }
  updateTimeline(accumulator, extractString(record.timestamp))
  if (record.type === 'session') {
    const sessionId = extractString(record.id)
    if (sessionId) {
      accumulator.sessionId = sessionId
    }
    accumulator.cwd = extractString(record.cwd) ?? accumulator.cwd
    const title = extractString(record.title)
    if (title) {
      accumulator.title = title
    }
  } else if (record.type === 'session_info') {
    accumulator.title = extractString(record.name) ?? null
  }
  state.tree.consume(record)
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
    tree: new PiSessionTreeIndexFold(messages?.active === true)
  })
}

function createMessageGraphResumeState(state: MessageGraphParseState): ResumableSessionParseState {
  return {
    consumeLine: (line) => consumeMessageGraphRecordLine(state, line),
    identity: () => accumulatorSessionIdentity(state.accumulator),
    clone: () =>
      createMessageGraphResumeState({
        accumulator: cloneSessionAccumulator(state.accumulator),
        tree: state.tree.clone()
      }),
    touchFile: (file) => {
      state.accumulator.modifiedAt = file.modifiedAt
    },
    finalize: (platform, options) => finalizePiSessionTree(state, platform, options)
  }
}

function finalizePiSessionTree(
  state: MessageGraphParseState,
  platform: NodeJS.Platform,
  options?: { executionHostId?: ExecutionHostId; executionHostPlatform?: NodeJS.Platform | null }
): PiAiVaultSession | null {
  const tree = state.tree.finalize()
  const accumulator = cloneSessionAccumulator(state.accumulator)
  accumulator.sessionId = tree.sessionId ?? accumulator.sessionId
  accumulator.cwd = tree.cwd ?? accumulator.cwd
  accumulator.title = tree.title
  accumulator.fallbackTitle = tree.fallbackTitle
  accumulator.model = tree.summary.model
  accumulator.messageCount = tree.summary.activeMessageCount
  accumulator.totalTokens = tree.summary.rawTokens
  if (tree.firstUserPrompt) {
    accumulator.firstUserPrompt = tree.firstUserPrompt
  }
  for (const preview of tree.previews) {
    addPreviewMessage(accumulator, {
      role: preview.role,
      text: preview.text,
      ...(preview.timestamp === null ? {} : { timestamp: preview.timestamp })
    })
  }
  if (accumulator.messages.active) {
    for (const message of tree.transcript) {
      accumulator.messages.push(message)
    }
  }
  const session = finalizeSession(accumulator, platform, {
    ...options,
    ...(tree.title ? { titleKind: 'named' as const } : {})
  })
  return session ? { ...session, piTree: tree.summary } : null
}

async function parseMessageGraphSessionLines(args: {
  agent: MessageGraphAgent
  file: FileWithMtime
  lines: AsyncIterable<string> | Iterable<string>
  platform: NodeJS.Platform
  options?: ParserSessionOptions
  messages?: TranscriptMessageSink
}): Promise<PiAiVaultSession | null> {
  const state = createMessageGraphSessionResumeState(args.agent, args.file, args.messages)
  for await (const line of args.lines) {
    state.consumeLine(line)
  }
  return state.finalize(args.platform, args.options)
}
