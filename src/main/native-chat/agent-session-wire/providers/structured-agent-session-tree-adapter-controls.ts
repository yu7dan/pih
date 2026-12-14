import type {
  StructuredAgentSessionTreeParams,
  StructuredAgentSessionTreeResult
} from '../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-tree-params'

export type StructuredAgentSessionTreeMethod = (
  input: StructuredAgentSessionTreeParams
) => Promise<StructuredAgentSessionTreeResult>

export type StructuredAgentSessionTreeAdapterControls = {
  sessionTree?: StructuredAgentSessionTreeMethod
}
