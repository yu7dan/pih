import type { AgentSessionRecord } from '../../../shared/agent-session/lifecycle/agent-session-record'

/** Pi-only shared homes: seeded records carry Pi identity so attaches and reveals resolve them. */
export function teammateTabsRecordFields(
  ids: readonly string[],
  overrides: Readonly<Record<string, Partial<AgentSessionRecord>>>
): Record<string, Partial<AgentSessionRecord>> {
  return Object.fromEntries(
    ids.map((sessionId) => [sessionId, { ...piFields(sessionId), ...overrides[sessionId] }])
  )
}

function piFields(sessionId: string): Partial<AgentSessionRecord> {
  return {
    provider: 'pi',
    accountHome: { variable: 'PI_CODING_AGENT_DIR', path: '/home/dev/.pi/agent' },
    providerHandleChain: [
      {
        linkId: 'link-1',
        origin: 'created',
        mintedAtFence: 7,
        observedAt: 1_000,
        handle: { transport: 'jsonl-rpc', agent: 'pi', nativeId: `pi-${sessionId}` }
      }
    ]
  }
}
