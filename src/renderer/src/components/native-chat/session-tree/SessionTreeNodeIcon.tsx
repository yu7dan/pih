import {
  Brain,
  CircleDot,
  Cpu,
  GitFork,
  Info,
  Minimize2,
  Puzzle,
  Sparkles,
  User,
  Wrench,
  type LucideIcon
} from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { SessionTreeEntryKind } from './session-tree-types'

const KIND_ICONS: Record<SessionTreeEntryKind, LucideIcon> = {
  user: User,
  assistant: Sparkles,
  tool: Wrench,
  system: Info,
  model: Cpu,
  thinking: Brain,
  compaction: Minimize2,
  'branch-summary': GitFork,
  custom: Puzzle,
  info: Info,
  other: CircleDot
}

export function SessionTreeNodeIcon({
  kind,
  className
}: {
  kind: SessionTreeEntryKind
  className?: string
}): React.JSX.Element {
  const Icon = KIND_ICONS[kind]
  return <Icon aria-hidden className={cn('size-3.5 shrink-0 opacity-70', className)} />
}
