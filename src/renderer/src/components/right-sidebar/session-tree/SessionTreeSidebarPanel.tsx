import { useMemo } from 'react'
import { ListTree } from 'lucide-react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { selectFocusedChatTab } from '@/lib/focused-chat-workers'
import {
  structuredAgentSessionOwnerForTab,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { SessionTreePanel } from '../../native-chat/session-tree/SessionTreePanel'
import { usePiSessionTreeSource } from '../../native-chat/session-tree/session-tree-source'

const LOCAL_TARGET: RuntimeClientTarget = { kind: 'local' }

/**
 * Right-sidebar host for the Pi session tree. Renders the focused chat's tree; the sidebar tab
 * registration (activity item + panel content) is the remaining integration seam.
 */
export default function SessionTreeSidebarPanel({
  isVisible = true
}: {
  isVisible?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const tab = useAppStore((state) => selectFocusedChatTab(state, state.activeWorktreeId))
  const owner = useAppStore((state) => (tab ? structuredAgentSessionOwnerForTab(state, tab) : null))
  const target = useMemo<RuntimeClientTarget>(
    () => structuredAgentSessionTargetForHost(owner) ?? LOCAL_TARGET,
    [owner]
  )
  const agent = tab?.agentSessionAgent ?? ''
  const sessionId = tab?.entityId ?? ''
  const source = usePiSessionTreeSource({
    target,
    sessionId,
    agent,
    enabled: tab !== null && isVisible
  })
  return (
    <div
      data-session-tree-sidebar=""
      className="pih-inner-light flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground [--chat-canvas:var(--sidebar)] [--chat-sheet:var(--sidebar)] [--chat-foreground:var(--sidebar-foreground)] [--chat-foreground-strong:var(--sidebar-foreground)] [--chat-foreground-faint:color-mix(in_srgb,var(--sidebar-foreground)_62%,var(--sidebar))] [--chat-focus-ring:var(--sidebar-ring)]"
    >
      {tab ? (
        <SessionTreePanel source={source} variant="sidebar" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
          <ListTree aria-hidden className="size-4 text-sidebar-foreground/60" />
          <p className="text-xs font-medium">
            {t('components.native-chat.sessionTree.sidebar.noChatTitle', 'No chat in focus')}
          </p>
          <p className="max-w-56 text-2xs text-sidebar-foreground/60">
            {t(
              'components.native-chat.sessionTree.sidebar.noChatBody',
              'Focus a Pi chat to browse its branches, labels and fork points.'
            )}
          </p>
        </div>
      )}
    </div>
  )
}
