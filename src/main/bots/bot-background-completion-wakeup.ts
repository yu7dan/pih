import type { BotAgent } from '../../shared/bot-types'

const BACKGROUND_COMPLETION_STARTS_TURN: ReadonlySet<BotAgent> = new Set()

export function botBackgroundCompletionStartsTurn(agent: BotAgent): boolean {
  return BACKGROUND_COMPLETION_STARTS_TURN.has(agent)
}
