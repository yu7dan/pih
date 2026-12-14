// TEMP(wave2-integration): bridge shim for Track 2A non-Pi files — delete during Wave 2 merge
export type CodexHistoryMoveOutcome =
  | 'moved'
  | 'busy'
  | 'no_lock_helper'
  | 'refused'
  | 'incomplete'
  | 'failed'

export class CodexHistoryMoveReport {
  constructor(
    _deps: {
      markerPath: () => string
      wslHomeCount: () => number
      currentHomes: () => string[] | null
    }
  ) {}

  record(_homeKey: string, _outcome: CodexHistoryMoveOutcome): void {}
  forget(_homeKey: string): void {}
  report(_listedHomes: string[]): Promise<void> {
    return Promise.resolve()
  }
}
