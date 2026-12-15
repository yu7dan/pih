import { SpringCollapse } from '@/components/ui/motion'

/** Mount children only while open or closing; keep open-only work inside a child component. */
export function NativeChatExpandable({
  open,
  children
}: {
  open: boolean
  children: React.ReactNode
}): React.JSX.Element {
  return <SpringCollapse open={open}>{children}</SpringCollapse>
}
