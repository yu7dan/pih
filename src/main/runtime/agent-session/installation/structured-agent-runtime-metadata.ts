import { PI_RPC_RUNTIME_METADATA } from '../../../pi/rpc-runtime-metadata'
import type { StructuredAgentRuntimeMetadata } from './structured-agent-runtime-registration-types'

export type StructuredAgentRuntimeCatalogEntry = {
  kind: 'pi'
  metadata: StructuredAgentRuntimeMetadata
}

// One roster supplies both metadata readers and the host's synchronous adapter factories.
export const STRUCTURED_AGENT_RUNTIME_CATALOG: readonly StructuredAgentRuntimeCatalogEntry[] = [
  { kind: 'pi', metadata: PI_RPC_RUNTIME_METADATA }
]

export const STRUCTURED_AGENT_RUNTIME_METADATA: readonly StructuredAgentRuntimeMetadata[] =
  STRUCTURED_AGENT_RUNTIME_CATALOG.map(({ metadata }) => metadata)

/** The metadata of `agent`, without constructing its adapter or installing the host. */
export function structuredAgentRuntimeMetadata(
  agent: string
): StructuredAgentRuntimeMetadata | null {
  return (
    STRUCTURED_AGENT_RUNTIME_METADATA.find(({ definition }) => definition.agent === agent) ?? null
  )
}

/** The seed options `agent` still registers: a key it stopped offering would refuse the create. */
export function supportedStructuredSeedOptions(
  agent: string,
  options: Readonly<Record<string, string>> | undefined
): Record<string, string> {
  const definition = structuredAgentRuntimeMetadata(agent)?.definition
  return Object.fromEntries(
    Object.entries(options ?? {}).filter(([key]) => definition?.restingOptions.acceptsKey(key))
  )
}
