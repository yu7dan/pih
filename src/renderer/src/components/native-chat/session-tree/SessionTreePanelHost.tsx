import { useTranslate } from '@/i18n/use-translate'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { SessionTreePanel } from './SessionTreePanel'
import { usePiSessionTreeSource } from './session-tree-source'

/** Floating session-tree drawer for a native chat pane, opened from its header. */
export function SessionTreePanelHost({
  open,
  onClose,
  target,
  sessionId,
  agent
}: {
  open: boolean
  onClose: () => void
  target: RuntimeClientTarget
  sessionId: string
  agent: string
}): React.JSX.Element | null {
  const t = useTranslate()
  const source = usePiSessionTreeSource({ target, sessionId, agent, enabled: open })
  if (!open) {
    return null
  }
  return (
    <aside
      aria-label={t('components.native-chat.sessionTree.title', 'Session tree')}
      data-session-tree-host=""
      className="absolute top-[var(--orca-pane-title-height,calc(var(--spacing)*6))] right-0 bottom-0 z-30 flex w-88 max-w-[88%] flex-col overflow-hidden border-l border-border bg-chat-sheet animate-in duration-200 ease-out fade-in-0 slide-in-from-right-2 motion-reduce:animate-none"
    >
      <SessionTreePanel source={source} onClose={onClose} />
    </aside>
  )
}
