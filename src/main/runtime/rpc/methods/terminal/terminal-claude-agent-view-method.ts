import { defineMethod, defineStreamingMethod } from '../../core'
import { TerminalViewClaudeAgent } from '../../../../../shared/rpc-contract/terminal/terminal-unary-params'
import type { ClaudeAgentViewResult } from '../../../../../shared/agent-hook-listener/providers/claude/view/claude-agent-view'

export const TERMINAL_CLAUDE_AGENT_VIEW_METHODS = [
  defineStreamingMethod({
    name: 'terminal.subscribeClaudeAgentViews',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async () => {}
  }),
  defineMethod({
    name: 'terminal.viewClaudeAgent',
    permission: 'workspace',
    share: 'not-shared',
    params: TerminalViewClaudeAgent,
    handler: async (): Promise<{ view: ClaudeAgentViewResult }> => ({
      view: { status: 'unsupported' }
    })
  })
]
