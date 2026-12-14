// The owner's plugins see and act on a teammate's agents on this host as they do a paired computer's:
// named by the Home they run in, never by the teammate's own workspace key. The owner's own agents
// reach plugins exactly as before.
import { afterEach, expect, it, vi } from 'vitest'
import { buildBody, postHookEvent } from '../../agent-hooks/server/testing/server.test-fixtures'
import { setPluginHookRunner } from '../../plugins/hooks/plugin-hook-dispatch'
import { pluginAgentStatuses } from '../../plugins/runtime/plugin-runtime-binding'
import { makePaneKey } from '../../../shared/workspace-layout/stable-pane-id'
import { rig, settleTeammateRig, TEAMMATE } from './teammate-tabs.test-support'
import { applyAgentLaunchPluginHook } from '../../ipc/pty/spawn/spawn-agent-launch-plugin-hook'
import { personWorkspaceKey } from '../../../shared/workspace/identity/person-workspace-key'
import { agentHooks, bothTerminals } from './teammate-terminals.test-support'

afterEach(async () => {
  setPluginHookRunner(null)
  await settleTeammateRig()
})

type Rig = Awaited<ReturnType<typeof rig>>
type Hooks = Awaited<ReturnType<typeof agentHooks>>

/** A Pi tool_call hook post from a terminal's pane, as Pi's extension hook reports it. */
const preToolUse = async (r: Rig, hooks: Hooks, terminalTabId: string, session: string) => {
  const [tabId, leafId] = terminalTabId.split('::')
  const overrides = {
    paneKey: makePaneKey(tabId!, leafId!),
    tabId: tabId!,
    worktreeId: r.workspace
  }
  await postHookEvent(
    hooks.server,
    buildBody(
      { hook_event_name: 'before_agent_start', session_id: session, prompt: 'go' },
      overrides
    ),
    '/hook/pi'
  )
  return postHookEvent(
    hooks.server,
    buildBody(
      {
        hook_event_name: 'tool_call',
        session_id: session,
        tool_name: 'Bash',
        tool_input: { command: 'ls' }
      },
      overrides
    ),
    '/hook/pi'
  )
}
it('runs an owner’s plugin on a teammate’s Pi tool call, named by the Home', async () => {
  const r = await rig()
  const { mates } = await bothTerminals(r)
  const hooks = await agentHooks(r)
  const seen: unknown[] = []
  setPluginHookRunner({
    wants: (event) => event === 'agent.tool.before',
    run: async (_event, payload) => {
      seen.push(payload)
      return { kind: 'deny', pluginKey: 'guard', reason: 'not here' }
    }
  })
  try {
    const answer = await preToolUse(r, hooks, mates.id, 'mate-session')

    expect(answer.status).toBe(204)
    await vi.waitFor(() =>
      expect(seen).toMatchObject([{ agent: 'pi', workspaceId: r.workspace, tool: 'Bash' }])
    )
    expect(JSON.stringify(seen)).not.toContain('person:')
  } finally {
    hooks.detach()
  }
})

it('lists a teammate’s agent to plugins in the Home, and the owner’s rows as the hook server has them', async () => {
  const r = await rig()
  const { owners, mates } = await bothTerminals(r)
  const hooks = await agentHooks(r)
  const ownersRun: unknown[] = []
  setPluginHookRunner({
    wants: (event) => event === 'agent.tool.before',
    run: async (_event, payload) => {
      ownersRun.push(payload)
      return { kind: 'continue', payload }
    }
  })
  const pane = (id: string) => makePaneKey(id.split('::')[0]!, id.split('::')[1]!)
  try {
    hooks.report({ paneKey: pane(mates.id), worktreeId: r.workspace, state: 'working' })
    hooks.report({ paneKey: pane(owners.id), worktreeId: r.workspace, state: 'working' })
    const raw = hooks.server.getStatusSnapshot()
    const listed = pluginAgentStatuses(hooks.server)()

    expect(raw.find((row) => row.paneKey === pane(mates.id))?.worktreeId).toMatch(/^person:/)
    expect(listed.find((row) => row.paneKey === pane(mates.id))?.worktreeId).toBe(r.workspace)
    expect(JSON.stringify(listed)).not.toContain('person:')
    // The owner's rows are the hook server's own, byte for byte.
    const ownersRow = raw.find((row) => row.paneKey === pane(owners.id))
    expect(JSON.stringify(listed.find((row) => row.paneKey === pane(owners.id)))).toBe(
      JSON.stringify(ownersRow)
    )

    // And the owner's agent's tool call reaches the plugin byte for byte as before.
    expect((await preToolUse(r, hooks, owners.id, 'owner-session')).status).toBe(204)
    await vi.waitFor(() =>
      expect(ownersRun).toEqual([
        {
          agent: 'pi',
          workspaceId: r.workspace,
          tool: 'Bash',
          input: { command: 'ls' }
        }
      ])
    )
  } finally {
    hooks.detach()
  }
})

it('runs agent.launch.before on a teammate’s agent as a launch in the Home, its folder kind and all', async () => {
  const K = personWorkspaceKey({ folderWorkspaceId: 'home-folder', ...TEAMMATE })
  const seen: unknown[] = []
  setPluginHookRunner({
    wants: (event) => event === 'agent.launch.before',
    run: async (_event, payload) => {
      seen.push(payload)
      return { kind: 'continue', payload }
    }
  })

  await applyAgentLaunchPluginHook(
    { launchAgent: 'pi', command: 'claude', worktreeId: K },
    undefined
  )

  expect(seen).toMatchObject([{ workspaceId: 'folder:home-folder', workspaceKind: 'folder' }])
})
