import type { NativeChatShellExecution } from '../../../../../../shared/native-chat/input/commands/native-chat-shell-run'
import { NativeChatShellCard } from './shell-card'

export type NativeChatShellResultRowProps = {
  result: NativeChatShellExecution
  running: boolean
  onDismiss: () => void
  onCancel?: () => void
  onOpenTerminal?: () => void
  terminalAction?: 'open' | 'switch'
  startedAt?: number | null
  finishedAt?: number | null
  durationMs?: number | null
  cancelled?: boolean
}

/** Compatibility wrapper: Pih chat surfaces render the shared structured Shell command card. */
export function NativeChatShellResultRow({
  result,
  running,
  onDismiss,
  onCancel,
  onOpenTerminal,
  terminalAction,
  startedAt,
  finishedAt,
  durationMs,
  cancelled
}: NativeChatShellResultRowProps): React.JSX.Element {
  return (
    <NativeChatShellCard
      command={result.command}
      output={result.output}
      {...(result.error ? { error: result.error } : {})}
      exitCode={result.exitCode}
      ok={result.ok}
      running={running}
      cancelled={cancelled}
      startedAt={startedAt}
      finishedAt={finishedAt}
      durationMs={durationMs}
      onCancel={onCancel}
      onOpenTerminal={onOpenTerminal}
      terminalAction={terminalAction}
      onDismiss={onDismiss}
    />
  )
}
