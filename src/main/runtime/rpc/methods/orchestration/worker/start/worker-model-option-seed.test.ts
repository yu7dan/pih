import { expect, it, vi } from 'vitest'
import { refuse } from '../../../../../../../shared/agent-session/failures/agent-session-wire-refusals'
import { agentSessionConversationView } from '../../../../../../../shared/agent-session/lifecycle/leases/agent-session-conversation-view'
import {
  agentSessionLeaseFixture,
  agentSessionRecordFixture
} from '../../../../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import type { GlobalSettings } from '../../../../../../../shared/settings/global-settings-types'
import type { StructuredAgentSessionHost } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { setStructuredAgentSessionHost } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { structuredAgentRuntimeMetadata } from '../../../../../agent-session/installation/structured-agent-runtime-metadata'
import '../../../../../orchestration/db/contract-constants'
import '../../../../../orchestration/db/messages/mailbox-routing-page'
import '../../../../../orchestration/db/dispatch-row-writer'
import '../../../../../orchestration/db/attempt-outcome-projection'
import { createWorkerReleaseFixture } from '../release/worker-release.test-fixture'
import { startWorker } from '../worker-start-method'

const SESSION = '7d2e4a1b-9c3f-4e8a-8b12-3f4a5b6c7d8e'
const WORKSPACE = 'repo::worktree'

type Scenario = {
  name: string
  model?: string
  effort?: string
  settings: Partial<Pick<GlobalSettings, 'nativeChatSessionOptions' | 'agentLaunchChoices'>>
  expected: Record<string, string> | undefined
}

it.each<Scenario>([
  {
    name: 'Pi --model and --effort override Settings > Agents and remembered chat picks',
    model: 'anthropic/claude-sonnet-4-5',
    effort: 'low',
    settings: {
      nativeChatSessionOptions: {
        pi: {
          model: 'openai/gpt-5',
          valuesByModel: { 'openai/gpt-5': { effort: 'medium' } }
        }
      },
      agentLaunchChoices: {
        pi: { model: 'openai/gpt-5', options: { effort: 'high' } }
      }
    },
    expected: { model: 'anthropic/claude-sonnet-4-5', effort: 'low' }
  },
  {
    name: 'Pi --model applies Settings > Agents options configured for that model',
    model: 'openai/gpt-5',
    settings: {
      nativeChatSessionOptions: {
        pi: {
          model: 'anthropic/claude-sonnet-4-5',
          valuesByModel: { 'anthropic/claude-sonnet-4-5': { effort: 'low' } }
        }
      },
      agentLaunchChoices: {
        pi: { model: 'openai/gpt-5', options: { effort: 'xhigh' } }
      }
    },
    expected: { model: 'openai/gpt-5', effort: 'xhigh' }
  },
  {
    name: 'Pi without --model seeds from Settings > Agents and ignores remembered chat picks',
    settings: {
      nativeChatSessionOptions: {
        pi: {
          model: 'anthropic/claude-sonnet-4-5',
          valuesByModel: { 'anthropic/claude-sonnet-4-5': { effort: 'low' } }
        }
      },
      agentLaunchChoices: {
        pi: { model: 'openai/gpt-5', options: { effort: 'high' } }
      }
    },
    expected: { model: 'openai/gpt-5', effort: 'high' }
  },
  {
    name: 'Pi without --model or Settings > Agents default ignores remembered chat picks',
    settings: {
      nativeChatSessionOptions: {
        pi: {
          model: 'anthropic/claude-sonnet-4-5',
          valuesByModel: { 'anthropic/claude-sonnet-4-5': { effort: 'low' } }
        }
      }
    },
    expected: undefined
  }
])('$name', async (scenario) => {
  const { db, runtime } = createWorkerReleaseFixture()
  const record = {
    ...agentSessionRecordFixture(agentSessionLeaseFixture({ sessionId: SESSION })),
    provider: 'pi'
  }
  const create = vi.fn<StructuredAgentSessionHost['create']>().mockResolvedValue({
    ok: false,
    refusal: refuse(
      'agent_session_operation_invalid',
      { reason: 'requestMalformed' },
      'Test stops at chat creation.'
    )
  })
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stub supplies only the settings read by worker and chat seeding.
  vi.spyOn(runtime, 'requireStore').mockReturnValue({
    getSettings: () => ({
      ...scenario.settings,
      nativeChatProviders: { pi: true }
    })
  } as never)
  vi.spyOn(runtime, 'getStructuredAgentSessionCreateSupport').mockResolvedValue({ supported: true })
  vi.spyOn(runtime, 'ensureStructuredAgentSessionHost').mockResolvedValue()
  vi.spyOn(runtime, 'resolveStructuredAgentSessionCreateIntent').mockImplementation(
    async ({ envelope, agent: provider }) => ({
      envelope: { ...envelope, expectedRuntimeFence: null, payloadFingerprint: '' },
      provider,
      agent: provider,
      runtimeKind: 'native',
      location: { ...record.location, workspaceId: WORKSPACE },
      accountHome: record.accountHome,
      options: runtime.structuredAgentSessionLaunchSeedOptions(provider)
    })
  )
  const host = {
    create,
    captureAgentStartDestination: () => null,
    publishBackgroundTasks: () => {},
    reads: { childLaunchPermissionMode: () => undefined },
    deps: {
      adapter: {
        runningPermissionMode: () => undefined,
        permissionModeRequiresAcquisition: () => false
      },
      store: {
        getRecord: (id: string) => (id === SESSION ? record : null),
        getConversation: (id: string) =>
          id === SESSION ? agentSessionConversationView(record) : null,
        listConversations: () => [agentSessionConversationView(record)],
        getOperationRow: () => null
      },
      agents: {
        definition: (provider: string) =>
          structuredAgentRuntimeMetadata(provider)?.definition ?? null
      }
    }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stub ends the launch at host create and supplies the reads made before it.
  setStructuredAgentSessionHost(host as never)
  try {
    await startWorker(
      {
        from: 'term_coord',
        spec: 'Do work',
        agent: 'pi',
        ...(scenario.model ? { model: scenario.model } : {}),
        ...(scenario.effort ? { effort: scenario.effort } : {})
      },
      { runtime }
    )
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.lastCall?.[1].options).toEqual(scenario.expected)
  } finally {
    setStructuredAgentSessionHost(null)
    db.close()
    vi.restoreAllMocks()
  }
})

it('refuses Pi --effort without --model', async () => {
  const { db, runtime } = createWorkerReleaseFixture()
  await expect(
    startWorker({ from: 'term_coord', spec: 'Do work', agent: 'pi', effort: 'low' }, { runtime })
  ).rejects.toMatchObject({ code: 'invalid_argument', message: '--effort requires --model.' })
  db.close()
  vi.restoreAllMocks()
})
