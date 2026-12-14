import type { StructuredAgentSessionTargetSelection } from './structured-agent-session-send-mutation'

/**
 * Explicit steer/follow-up intent, independent of whether Orca holds the message as a queued card.
 * Contract for Pi backend: `steer` -> Pi RPC prompt `streamingBehavior: 'steer'`;
 * `follow-up` -> `streamingBehavior: 'followUp'`; absent while idle (omit streamingBehavior).
 */
export type StructuredAgentSessionDeliveryIntent = 'steer' | 'follow-up'

/** A message picked for another agent than the chat runs. */
export function structuredAgentSessionSendSwitchesAgent(
  targetAgent: string | undefined,
  currentAgent: string | undefined
): boolean {
  return targetAgent !== undefined && currentAgent !== undefined && targetAgent !== currentAgent
}

/** The one rule: a message for another agent never joins the running agent's turn. */
export function structuredAgentSessionSendDelivery(input: {
  requested: 'queue-if-active' | undefined
  targetAgent: string | undefined
  currentAgent: string | undefined
}): 'queue' | 'steer' {
  return input.requested === 'queue-if-active' ||
    structuredAgentSessionSendSwitchesAgent(input.targetAgent, input.currentAgent)
    ? 'queue'
    : 'steer'
}

/** What a client puts on the wire: its intent and the pick, never a decision about the pick. */
export function structuredAgentSessionSendWire(input: {
  requested: 'queue-if-active' | undefined
  queueSupported: boolean
  targetSelection: StructuredAgentSessionTargetSelection | undefined
  currentAgent: string
  /** Explicit mid-turn steer/follow-up intent; omitted when idle or when no intent was chosen. */
  deliveryIntent?: StructuredAgentSessionDeliveryIntent
}): {
  delivery?: 'queue-if-active'
  deliveryIntent?: StructuredAgentSessionDeliveryIntent
  targetSelection?: StructuredAgentSessionTargetSelection
} {
  const switches = structuredAgentSessionSendSwitchesAgent(
    input.targetSelection?.agent,
    input.currentAgent
  )
  const queues =
    structuredAgentSessionSendDelivery({
      requested: input.requested,
      targetAgent: input.targetSelection?.agent,
      currentAgent: input.currentAgent
    }) === 'queue'
  const intent =
    input.deliveryIntent === undefined
      ? undefined
      : switches && input.deliveryIntent === 'steer'
        ? ('follow-up' as const)
        : input.deliveryIntent
  return {
    ...(queues && input.queueSupported ? { delivery: 'queue-if-active' as const } : {}),
    ...(intent ? { deliveryIntent: intent } : {}),
    ...(input.targetSelection ? { targetSelection: input.targetSelection } : {})
  }
}
