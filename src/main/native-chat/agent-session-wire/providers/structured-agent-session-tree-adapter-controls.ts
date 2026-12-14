import type {
  StructuredAgentSessionTreeParams,
  StructuredAgentSessionTreeResult
} from '../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-tree-params'

export type StructuredAgentSessionTreeAdapterControls = {
  /** Native session tree and fork/switch operations; resting or older providers return a failure result. */
  sessionTree?(input: StructuredAgentSessionTreeParams): Promise<StructuredAgentSessionTreeResult>
}
