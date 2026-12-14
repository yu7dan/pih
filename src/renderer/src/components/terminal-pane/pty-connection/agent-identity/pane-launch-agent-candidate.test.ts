import { expect, it } from 'vitest'
import {
  paneShouldAnswerOscColorQueries,
  type PaneLaunchAgentPaneSlice
} from './pane-launch-agent-candidate'

it('prefers the pane own agent over the tab agent when deciding OSC color replies', () => {
  const cases: [string, PaneLaunchAgentPaneSlice['startup'], string | undefined, boolean][] = [
    ['antigravity', undefined, undefined, false],
    ['pi', undefined, undefined, true],
    ['pi', { launchAgent: 'antigravity' }, undefined, false],
    ['antigravity', { launchAgent: 'pi' }, undefined, true],
    ['pi', undefined, 'antigravity', false],
    ['antigravity', undefined, 'pi', true],
    ['pi', { launchAgent: 'other', command: 'C:\\Tools\\agy.exe' }, undefined, false],
    ['antigravity', { initialAgentStatus: { agent: 'pi' } }, undefined, true]
  ]
  for (const [tabAgent, startup, registered, expected] of cases) {
    expect(
      paneShouldAnswerOscColorQueries(
        {
          tabsByWorktree: { wt: [{ id: 'tab', launchAgent: tabAgent }] },
          agentLaunchConfigByPaneKey: registered
            ? { pane: { identity: { agentType: registered } } }
            : {}
        },
        { worktreeId: 'wt', tabId: 'tab', paneKey: 'pane', ...(startup ? { startup } : {}) }
      )
    ).toBe(expected)
  }
})
