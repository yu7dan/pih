import { PI_RPC_AGENT } from '../../../../pi/rpc-agent-definition'
import type { StructuredAgentSessionAdapter } from '../structured-agent-session-adapter'
import { StructuredAgentSessionAdapterRouter } from '../structured-agent-session-adapter-router'
import type { StructuredAgentDefinition } from '../structured-agent-definition'
import { StructuredAgentRegistry } from '../structured-agent-registry'

// oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: test double has no methods; registry only reads optional methods.
const NO_METHODS = {} as StructuredAgentSessionAdapter

const TEST_CLAUDE_AGENT: StructuredAgentDefinition = {
  ...PI_RPC_AGENT,
  agent: 'claude'
}

const TEST_CODEX_AGENT: StructuredAgentDefinition = {
  ...PI_RPC_AGENT,
  agent: 'codex'
}

function declaringNothing(definition: StructuredAgentDefinition): StructuredAgentDefinition {
  return {
    ...definition,
    capabilities: {
      rewind: false,
      compact: false,
      threadGoal: false,
      contextUsage: false,
      imagePrompts: false,
      steering: definition.capabilities.steering,
      approvalEnforcement: definition.capabilities.approvalEnforcement
    },
    restingOptions: {
      acceptsKey: () => false,
      fallbackModels: () => null,
      effortDefaultsToModel: false
    }
  }
}

export function structuredAgentsDeclaringNothing(
  definitions: readonly StructuredAgentDefinition[]
): StructuredAgentRegistry {
  return new StructuredAgentRegistry(
    definitions.map((definition) => ({
      definition: declaringNothing(definition),
      adapter: NO_METHODS
    }))
  )
}

export const NO_STRUCTURED_AGENTS = structuredAgentsDeclaringNothing([
  PI_RPC_AGENT,
  TEST_CLAUDE_AGENT,
  TEST_CODEX_AGENT
])

export function claudeAndCodexAgents(
  adapters:
    | { claude: StructuredAgentSessionAdapter; codex: StructuredAgentSessionAdapter }
    | StructuredAgentSessionAdapter = NO_METHODS
): StructuredAgentRegistry {
  const { claude, codex } = 'claude' in adapters ? adapters : { claude: adapters, codex: adapters }
  return new StructuredAgentRegistry([
    { definition: implementedBy(PI_RPC_AGENT, claude), adapter: claude },
    { definition: implementedBy(TEST_CLAUDE_AGENT, claude), adapter: claude },
    { definition: implementedBy(TEST_CODEX_AGENT, codex), adapter: codex }
  ])
}

export function claudeAndCodexDeclared(): StructuredAgentRegistry {
  const unused = (): never => {
    throw new Error('a registry never calls its adapters')
  }
  return claudeAndCodexAgents({
    ...NO_METHODS,
    compact: unused,
    changeThreadGoal: unused,
    prepareRewind: async (input) => ({
      ok: true,
      revert: { threadId: 'thread', beforeTurnId: input.beforeTurnId, keptTurnId: null }
    }),
    rewind: unused,
    recoverRewind: unused,
    copyConversation: unused
  })
}

export function claudeAndCodexRouter(
  adapters: { claude: StructuredAgentSessionAdapter; codex: StructuredAgentSessionAdapter },
  closeAdapters: () => Promise<void>
): StructuredAgentSessionAdapterRouter {
  return new StructuredAgentSessionAdapterRouter(claudeAndCodexAgents(adapters), closeAdapters)
}

function implementedBy(
  definition: StructuredAgentDefinition,
  adapter: StructuredAgentSessionAdapter
): StructuredAgentDefinition {
  const declared = definition.capabilities
  return {
    ...definition,
    capabilities: {
      ...declared,
      fork: adapter.copyConversation ? declared.fork : undefined,
      compact: declared.compact && Boolean(adapter.compact),
      threadGoal: declared.threadGoal && Boolean(adapter.changeThreadGoal),
      rewind:
        declared.rewind &&
        Boolean(adapter.forkForRewind || (adapter.rewind && adapter.recoverRewind))
    }
  }
}
