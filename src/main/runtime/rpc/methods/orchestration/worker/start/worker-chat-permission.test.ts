import { expect, it, vi } from 'vitest'
import { formatOrcaSessionAddress } from '../../../../../../../shared/agent-session/identity/orca-session-address'
import { testOrcaSessionId } from '../../../../../../../shared/agent-session/identity/orca-session-address-test-fixture'
import { refuse } from '../../../../../../../shared/agent-session/failures/agent-session-wire-refusals'
import { agentSessionConversationView } from '../../../../../../../shared/agent-session/lifecycle/leases/agent-session-conversation-view'
import {
  agentSessionLeaseFixture,
  agentSessionRecordFixture
} from '../../../../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { WorkerStartParams } from '../../../../../../../shared/rpc-contract/orchestration/orchestration-worker-start-params'
import type { StructuredAgentSessionHost } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { setStructuredAgentSessionHost } from '../../../../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import type { OrchestrationSessionCaller } from '../../../../../orchestration/addressing/orchestration-caller-identity'
import '../../../../../orchestration/db/contract-constants'
import '../../../../../orchestration/db/messages/mailbox-routing-page'
import '../../../../../orchestration/db/dispatch-row-writer'
import '../../../../../orchestration/db/attempt-outcome-projection'
import { createWorkerReleaseFixture } from '../release/worker-release.test-fixture'
import { startWorker } from '../worker-start-method'
import { snapshotCoordinatorChatPermission } from './worker-chat-permission'

const SESSION = testOrcaSessionId('4a1f6c2e-8b3d-4e7a-9c15-0d2b6e8f1a37')
const ADDRESS = formatOrcaSessionAddress(SESSION)
const WORKSPACE = 'repo::worktree'

it('snapshots no permission mode for a Pi coordinator chat', () => {
  const record = {
    ...agentSessionRecordFixture(agentSessionLeaseFixture({ sessionId: SESSION })),
    provider: 'pi',
    permissionMode: 'ask'
  }
  const host = {
    deps: {
      adapter: {
        runningPermissionMode: () => undefined,
        permissionModeRequiresAcquisition: () => false
      },
      store: {
        getRecord: (id: string) => (id === SESSION ? record : null)
      }
    },
    reads: { childLaunchPermissionMode: () => undefined }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the snapshot reads only the record and adapter hooks supplied here.
  setStructuredAgentSessionHost(host as never)
  try {
    const caller: OrchestrationSessionCaller = {
      address: ADDRESS,
      terminalHandle: null,
      paneKey: null,
      orcaSessionId: SESSION,
      sessionId: SESSION,
      workspaceId: WORKSPACE
    }
    expect(snapshotCoordinatorChatPermission(caller)).toBeUndefined()
  } finally {
    setStructuredAgentSessionHost(null)
  }
})

it('starts a Pi worker chat from a Pi coordinator without inventing permission options', async () => {
  const { db, runtime } = createWorkerReleaseFixture()
  const record = {
    ...agentSessionRecordFixture(agentSessionLeaseFixture({ sessionId: SESSION })),
    provider: 'pi',
    permissionMode: 'ask'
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
      nativeChatPermissionMode: 'full-access',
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
      accountHome: record.accountHome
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
      agents: { definition: () => null }
    }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stub ends the launch at host create and supplies the reads made before it.
  setStructuredAgentSessionHost(host as never)
  try {
    const caller: OrchestrationSessionCaller = {
      address: ADDRESS,
      terminalHandle: null,
      paneKey: null,
      orcaSessionId: SESSION,
      sessionId: SESSION,
      workspaceId: WORKSPACE
    }
    const receipt = await startWorker(
      { from: ADDRESS, spec: 'Do work', agent: 'pi' },
      { runtime, orchestrationCaller: caller }
    )
    expect(receipt).toMatchObject({ mode: { mode: 'structured' } })
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.lastCall?.[1].options?.permissionMode).toBeUndefined()
  } finally {
    setStructuredAgentSessionHost(null)
    db.close()
    vi.restoreAllMocks()
  }
})

it('refuses removed agent ids before any worker chat is created', async () => {
  const { db, runtime } = createWorkerReleaseFixture()
  const create = vi.spyOn(runtime, 'ensureStructuredAgentSessionHost')
  await expect(
    startWorker({ from: 'term_coord', spec: 'Do work', agent: 'codex' }, { runtime })
  ).rejects.toMatchObject({ code: 'agent_unconfigured' })
  expect(create).not.toHaveBeenCalled()
  db.close()
  vi.restoreAllMocks()
})

it('takes no permission override on worker-start', () => {
  const parsed = WorkerStartParams.safeParse({
    from: 'term_coord',
    spec: 'Do work',
    agent: 'pi',
    permission: 'full-access'
  })
  expect(parsed.success).toBe(true)
  expect(parsed.success && 'permission' in parsed.data).toBe(false)
})
