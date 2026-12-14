import { open } from 'node:fs/promises'
import { AGENT_SESSION_ATTACHMENT_MAX_BYTES } from '../../../../shared/agent-session/agent-session-attachments'
import {
  agentSessionFailureFact,
  type AgentSessionAttachmentProblem,
  type SubmissionRejectionFact
} from '../../../../shared/agent-session/failures/agent-session-failure'

export class PiInlineImageError extends Error {
  readonly failure: SubmissionRejectionFact

  constructor(message: string, failure: SubmissionRejectionFact) {
    super(message)
    this.name = 'PiInlineImageError'
    this.failure = failure
  }
}

function attachmentError(message: string, attachment: AgentSessionAttachmentProblem): Error {
  return new PiInlineImageError(message, agentSessionFailureFact('attachmentInvalid', { attachment }))
}

export async function readPiInlineImage(
  path: string,
  maxBytes = AGENT_SESSION_ATTACHMENT_MAX_BYTES,
  openImpl: typeof open = open
): Promise<Buffer> {
  const file = await openImpl(path, 'r')
  try {
    const tooLarge = (): Error =>
      attachmentError(`Pi image must be no larger than ${maxBytes} bytes`, {
        reason: 'tooLarge',
        limit: maxBytes
      })
    const info = await file.stat()
    if (!info.isFile()) {
      throw attachmentError('Pi image must be a file', { reason: 'notAFile' })
    }
    if (info.size > maxBytes) {
      throw tooLarge()
    }
    const buffer = Buffer.allocUnsafe(info.size + 1)
    let bytesRead = 0
    while (bytesRead < buffer.length) {
      const result = await file.read(buffer, bytesRead, buffer.length - bytesRead, bytesRead)
      if (result.bytesRead === 0) {
        break
      }
      bytesRead += result.bytesRead
    }
    // A file can grow after EOF; verify the open descriptor still matches the bytes read.
    const finalInfo = await file.stat()
    if (bytesRead > maxBytes) {
      throw tooLarge()
    }
    if (finalInfo.size !== bytesRead) {
      throw new Error('Pi image changed while it was read')
    }
    if (bytesRead === 0) {
      throw attachmentError('Pi image must be a non-empty file', { reason: 'empty' })
    }
    return buffer.subarray(0, bytesRead)
  } finally {
    await file.close()
  }
}
