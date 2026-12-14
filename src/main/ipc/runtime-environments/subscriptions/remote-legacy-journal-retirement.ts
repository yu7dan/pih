import type { LegacyJournalRetirementClaimParams } from '../../../../shared/remote-runtime/protocol/legacy-journal-retirement-relay'

export function observeRemoteLegacyJournalRetirement(
  _request: (runtimeId: string, params: LegacyJournalRetirementClaimParams) => Promise<unknown>,
  _isCurrent: () => boolean
): { available: (runtimeId: string) => void; close: () => void } {
  return {
    available: () => {},
    close: () => {}
  }
}
