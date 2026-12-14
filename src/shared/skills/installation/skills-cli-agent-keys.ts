import type { TuiAgent } from '../../agent-launch/catalog/tui-agent'

/** Community skills --agent keys per supported agent. */
export const SKILLS_CLI_AGENT_KEY_BY_TUI_AGENT = {
  pi: 'pi'
} satisfies Record<TuiAgent, string | null>
