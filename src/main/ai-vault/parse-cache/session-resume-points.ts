import { createHash } from 'node:crypto'
import type { SessionFileCandidate } from '../session-scanner-types'
import type { PrefixHasher } from '../transcripts/transcript-prefix-hasher'
import type { SessionParseCacheEntry, SessionParseResumePoint } from './session-parse-cache-store'

export function setResumePointMinBytesForTests(_bytes?: number): void {}

export function isResumePointCandidate(_candidate: SessionFileCandidate): boolean {
  return false
}

export function createPrefixHasher(_candidate: SessionFileCandidate): PrefixHasher {
  return createHash('sha256')
}

export async function restoreResumePoint(
  _candidate: SessionFileCandidate,
  _key: string,
  _row: SessionParseCacheEntry | undefined,
  _signal?: AbortSignal
): Promise<SessionParseResumePoint | null> {
  return null
}

export async function persistResumePoint(
  _candidate: SessionFileCandidate,
  _key: string,
  _resume: SessionParseResumePoint | null,
  _signal?: AbortSignal
): Promise<void> {}
