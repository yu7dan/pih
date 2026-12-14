import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { RuntimeCapability } from '../../../../../../shared/remote-runtime/protocol/protocol-version'

/** Only Pi is supported; its resume needs no per-agent capability gate. */
export function agentResumeHostAuthorityCapability(
  _agent: TuiAgent | null | undefined
): RuntimeCapability | undefined {
  return undefined
}
