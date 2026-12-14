import { SquareTerminal } from 'lucide-react'

export function ResourcePtyProcessIcon({
  process
}: {
  process: string | undefined
}): React.JSX.Element {
  void process
  return <SquareTerminal aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
}
