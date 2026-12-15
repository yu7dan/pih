import { CommandGroup, CommandItem } from '@/components/ui/command'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { useOptionalShortcutLabel } from '@/lib/keyboard/useShortcutLabel'
import { useTranslate } from '@/i18n/use-translate'
import { launchPiChatInGroup } from '@/components/tab-bar/pi-first/launch-pi-chat'
import { requestNativeChatComposerFocus } from '@/components/native-chat/composer/focus/native-chat-composer-focus-intent'
import {
  LandingItemShortcut,
  landingQueryMatches,
  useLandingResultsChange
} from './split-pane-landing-item'

const PI_QUERY_ALIASES = ['pi', 'start', 'start with pi', 'chat', 'new pi chat', 'agent']

export function landingPiQueryMatches(query: string): boolean {
  return PI_QUERY_ALIASES.some((alias) => landingQueryMatches(alias, query)) || query.trim() === ''
}

function launchPi(worktreeId: string, groupId: string): void {
  launchPiChatInGroup({
    worktreeId,
    groupId,
    launchSource: 'tab_bar_quick_launch',
    onFocusChat: (tabId) => requestNativeChatComposerFocus(tabId, { onlyIfFocusUnclaimed: true })
  })
}

/** The single primary landing action: start a Pi conversation with no agent picker or surface fork. */
export function LandingStartPiItem({
  worktreeId,
  groupId
}: {
  worktreeId: string
  groupId: string
}): React.JSX.Element {
  const t = useTranslate()
  const shortcut = useOptionalShortcutLabel('tab.newAgent')
  const label = t('components.tabGroup.splitPaneLanding.startWithPi', 'Start with Pi')
  return (
    <CommandItem value="pi" selection="palette" onSelect={() => launchPi(worktreeId, groupId)}>
      <AgentIcon agent="pi" size={16} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <LandingItemShortcut label={shortcut} />
    </CommandItem>
  )
}

/** Typed results stay Pi-only; Pi is the single default engine. */
export function LandingAgentResults({
  worktreeId,
  groupId,
  query,
  onResultsChange
}: {
  worktreeId: string
  groupId: string
  query: string
  onResultsChange: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const matches = landingPiQueryMatches(query) ? ['pi'] : []
  useLandingResultsChange(matches, onResultsChange)
  if (matches.length === 0) {
    return null
  }
  return (
    <CommandGroup heading={t('components.tabGroup.splitPaneLanding.pi', 'Pi')}>
      <CommandItem
        value="agent:pi"
        selection="palette"
        onSelect={() => launchPi(worktreeId, groupId)}
      >
        <AgentIcon agent="pi" size={16} />
        <span className="min-w-0 flex-1 truncate">
          {t('components.tabGroup.splitPaneLanding.startWithPi', 'Start with Pi')}
        </span>
      </CommandItem>
    </CommandGroup>
  )
}
