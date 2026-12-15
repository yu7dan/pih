import { isShellCommandDraft } from '../../../../../../shared/native-chat/input/commands/native-chat-shell-command'
import { NativeChatShellPill } from './NativeChatShellPill'
import { NativeChatShellResultRow } from './NativeChatShellResultRow'
import { useNativeChatShellControl } from './native-chat-shell-context'

/** Shell-mode affordances around the composer: mode pill inside the card and the latest result row. */
export function NativeChatShellPillForDraft({
  draft
}: {
  draft: string
}): React.JSX.Element | null {
  return isShellCommandDraft(draft) ? <NativeChatShellPill /> : null
}

export function NativeChatShellResult(): React.JSX.Element | null {
  const shell = useNativeChatShellControl()
  if (!shell.result) {
    return null
  }
  return (
    <NativeChatShellResultRow
      result={shell.result}
      running={shell.running}
      onDismiss={shell.dismiss}
      {...(shell.cancel ? { onCancel: shell.cancel } : {})}
      {...(shell.openTerminal ? { onOpenTerminal: shell.openTerminal } : {})}
      {...(shell.terminalAction ? { terminalAction: shell.terminalAction } : {})}
      startedAt={shell.startedAt ?? null}
      finishedAt={shell.finishedAt ?? null}
      cancelled={shell.cancelled}
    />
  )
}
