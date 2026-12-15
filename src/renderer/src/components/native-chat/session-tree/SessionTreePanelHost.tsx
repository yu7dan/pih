import { useTranslate } from '@/i18n/use-translate'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { SessionTreePanel } from './SessionTreePanel'
import { usePiSessionTreeSource } from './session-tree-source'

/** Floating glass session-tree panel for a native chat pane, opened from its header.
 *  It floats above the transcript with elevation instead of slicing through the composer. */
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
      className="pih-glass-strong pih-light-edge absolute top-[calc(var(--orca-pane-title-height,calc(var(--spacing)*6))+var(--spacing)*2)] right-2 bottom-2 z-30 flex w-88 max-w-[calc(100%-var(--spacing)*4)] flex-col overflow-hidden rounded-xl border border-floating-border shadow-dialog animate-in duration-200 ease-[var(--motion-ease-spring-soft)] fade-in-0 slide-in-from-right-3 motion-reduce:animate-none"
    >
      <SessionTreePanel source={source} onClose={onClose} />
    </aside>
  )
}
