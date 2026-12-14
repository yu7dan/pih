import { useCallback, useState } from 'react'
import type { NativeChatStructuredViewProps } from '../native-chat-view-types'
import { SessionTreePanelHost } from './SessionTreePanelHost'

/** Keeps a chat pane's session-tree drawer state in one hook: header toggle plus the host drawer. */
export function useNativeChatSessionTree(
  view: Pick<NativeChatStructuredViewProps, 'target' | 'sessionId' | 'agent'>
): {
  header: { opened: boolean; onToggle: () => void }
  host: React.JSX.Element
} {
  const [opened, setOpened] = useState(false)
  const onToggle = useCallback(() => setOpened((value) => !value), [])
  const onClose = useCallback(() => setOpened(false), [])
  return {
    header: { opened, onToggle },
    host: (
      <SessionTreePanelHost
        open={opened}
        onClose={onClose}
        target={view.target}
        sessionId={view.sessionId}
        agent={view.agent}
      />
    )
  }
}
