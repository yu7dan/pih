import type React from 'react'
import { cn } from '@/lib/class-names'
import type { TerminalAgent } from '../../../../../shared/agent-status/identity/terminal-agent'
import { AgentLetterIcon, PiIcon } from './agent-icon-glyphs'

export function AgentIcon({
  agent,
  size = 14,
  className,
  monochrome = false
}: {
  agent: TerminalAgent | null | undefined
  size?: number
  className?: string
  monochrome?: boolean
}): React.JSX.Element {
  const mutedClass = monochrome ? cn('grayscale opacity-75', className) : className
  if (agent === 'pi') {
    return <PiIcon size={size} className={mutedClass} />
  }
  return <AgentLetterIcon letter="?" size={size} className={className} />
}
