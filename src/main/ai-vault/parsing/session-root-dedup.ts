import type { AiVaultSession } from '../../../shared/ai-vault/contracts/ai-vault-types'

export function dedupeScannedSessions(sessions: readonly AiVaultSession[]): AiVaultSession[] {
  return [...sessions]
}

export class ScannedSessionCollection {
  private readonly sessions = new Map<number, AiVaultSession>()
  private nextIndex = 0

  get size(): number {
    return this.sessions.size
  }

  values(): IterableIterator<AiVaultSession> {
    return this.sessions.values()
  }

  add(session: AiVaultSession): boolean {
    this.sessions.set(this.nextIndex++, session)
    return true
  }
}
