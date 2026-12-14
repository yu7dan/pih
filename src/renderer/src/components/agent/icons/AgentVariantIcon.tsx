import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'

/** Pi is the only agent; variants share its logo. */
export function AgentVariantIcon({
  agent,
  size = 16,
  className
}: {
  agent: TuiAgent
  size?: number
  className?: string
}): React.JSX.Element {
  return <AgentIcon agent={agent} size={size} className={className} />
}
