import { createReadStream } from 'node:fs'
import {
  agentSessionRefusalError,
  isAgentSessionRefusalError
} from '../../../../shared/agent-session/failures/agent-session-wire-refusals'
import { sessionIdFromFileName } from '../../../ai-vault/parsing/session-scanner-accumulator'
import type { AgentType } from '../../../../shared/agent-status/contracts/agent-status-types'
import { extractString } from '../../../../shared/text/trimmed-string'
import { parseJsonObject } from '../../../ai-vault/parsing/session-json-object'
import { adoptedSourceFolder } from './adopted-source-folder'
import { decodeTranscriptStream } from '../../transcript-streaming/transcript-stream-lines'
import {
  isZstdTranscriptPath,
  zstdTranscriptStream
} from '../../transcript-streaming/transcript-zstd-decompression'

export type AdoptedTranscriptSource = {
  providerSessionId: string
  workspaceCwd: string
  /** Host-selected account store, never supplied by a wire caller or persisted. */
  conversationStore?: string
}

type AdoptedSourceIdentity = { sessionId: string | null; cwd: string | null }

export async function assertAdoptedSourceIdentity(
  source: AdoptedTranscriptSource,
  actual: AdoptedSourceIdentity,
  requireCwd = true,
  signal?: AbortSignal,
  agent?: AgentType
): Promise<void> {
  if (actual.sessionId !== source.providerSessionId) {
    throw new Error('The saved conversation does not match the requested provider identity.')
  }
  if (!requireCwd) {
    return
  }
  if (!actual.cwd) {
    throw new Error('This conversation belongs to another directory.')
  }
  if (
    (await adoptedSourceFolder(source.workspaceCwd, actual.cwd, signal, agent)) !==
    source.workspaceCwd
  ) {
    throw otherFolderRefusal()
  }
}

function otherFolderRefusal() {
  return agentSessionRefusalError(
    'agent_session_identity_required',
    { reason: 'transcriptUnreadable', otherFolder: true },
    'This conversation belongs to another directory.'
  )
}

export function adoptedTranscriptSourceObserver(input: {
  agent: AgentType
  filePath: string
  source: AdoptedTranscriptSource
  maxSourceBytes: number
  signal?: AbortSignal
}) {
  let sessionId: string | null = null
  let cwd: string | null = null
  const identity = async (): Promise<AdoptedSourceIdentity> => {
    if (input.agent === 'pi' && sessionIdFromFileName(input.filePath) !== sessionId) {
      throw new Error('The saved conversation header does not match its file identity.')
    }
    return { sessionId, cwd }
  }
  function observeRecord(record: Record<string, unknown> | null): boolean {
    if (!record) {
      return cwd !== null
    }
    if (input.agent === 'pi' && record.type === 'session') {
      sessionId = extractString(record.id)
      cwd = extractString(record.cwd)
    }
    return cwd !== null
  }

  return {
    observe(line: string): boolean {
      return observeRecord(parseJsonObject(line))
    },
    identity,
    async validate() {
      await assertAdoptedSourceIdentity(
        input.source,
        await identity(),
        true,
        input.signal,
        input.agent
      )
    }
  }
}

const ADOPTED_FOLDER_HEAD_BYTES = 16 * 1024 * 1024
const ADOPTED_SUMMARY_BYTES = 1024 * 1024

export function adoptionChecksFolder(agent: AgentType): boolean {
  return agent === 'pi'
}

type AdoptedTranscriptFolderInput = {
  agent: AgentType
  filePath: string
  source: AdoptedTranscriptSource
  signal?: AbortSignal
}

export async function resolveAdoptedTranscriptFolder(
  input: AdoptedTranscriptFolderInput
): Promise<string> {
  const { source } = input
  if (input.agent !== 'pi') {
    return source.workspaceCwd
  }
  try {
    const actual = await readAdoptedTranscriptHeadIdentity(input)
    if (!actual?.cwd) {
      return source.workspaceCwd
    }
    const folder = await adoptedSourceFolder(
      source.workspaceCwd,
      actual.cwd,
      input.signal,
      input.agent
    )
    if (folder === null) {
      throw otherFolderRefusal()
    }
    return folder
  } catch (error) {
    const refusal = isAgentSessionRefusalError(error) ? error.refusal : null
    if (refusal?.code === 'agent_session_identity_required' && refusal.details?.otherFolder) {
      throw error
    }
    return source.workspaceCwd
  }
}

async function readAdoptedTranscriptHeadIdentity(input: AdoptedTranscriptFolderInput) {
  const observer = adoptedTranscriptSourceObserver({
    ...input,
    maxSourceBytes: ADOPTED_SUMMARY_BYTES
  })
  const found = new AbortController()
  try {
    const raw = createReadStream(input.filePath, {
      end: ADOPTED_FOLDER_HEAD_BYTES - 1,
      signal: input.signal ? AbortSignal.any([input.signal, found.signal]) : found.signal
    })
    await decodeTranscriptStream(
      isZstdTranscriptPath(input.filePath) ? zstdTranscriptStream(raw) : raw,
      input.filePath,
      0,
      (line) => {
        if (observer.observe(line)) {
          found.abort()
        }
        return null
      },
      false
    )
  } catch (error) {
    if (!found.signal.aborted || input.signal?.aborted) {
      throw error
    }
  }
  return observer.identity()
}
