import type Database from '../../sqlite/sync-database'
import type { AgentJournalProducerLinkage } from '../../../shared/agent-session/journal/agent-session-journal-types'
import type { JournalThreadGoalSource } from './projection/journal-thread-goal-source'

export type ClaudeJournalSnapshot = {
  canonicalByToolUse: [string, string][]
  attemptByAgent: [string, number][]
  subagents: string[]
  backgroundSubagents: string[]
  launchOriginByKey: [string, string][]
  parents: [string, [string | undefined, AgentJournalProducerLinkage][]][]
  backgrounds: [string, { aliases: [string, unknown][] }][]
  threadGoal: JournalThreadGoalSource
}

export function readJournalDomainClaudeIdentities(
  _db: Database.Database,
  _prefix: readonly [string, string]
): Omit<ClaudeJournalSnapshot, 'threadGoal'> {
  return {
    canonicalByToolUse: [],
    attemptByAgent: [],
    subagents: [],
    backgroundSubagents: [],
    launchOriginByKey: [],
    parents: [],
    backgrounds: []
  }
}
