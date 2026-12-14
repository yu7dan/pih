import { createNonSecureContextUuid } from '../../identifiers/non-secure-context-uuid'

export const NESTED_REPO_RUNTIME_KINDS = ['local', 'runtime', 'ssh'] as const
export type NestedRepoRuntimeKind = (typeof NESTED_REPO_RUNTIME_KINDS)[number]

export function createNestedRepoScanAttemptId(): string {
  return createNonSecureContextUuid()
}
