import { NativeChatTextAttachmentScope } from '../media/text/NativeChatTextAttachments'
import { forwardRef, useCallback, useMemo, useState } from 'react'
import { NativeChatComposerPane } from './NativeChatComposerPane'
import { NativeChatCompactContext } from './controls/native-chat-compact-context'
import { NativeChatShellContext } from './controls/native-chat-shell-context'
import type { NativeChatShellExecution } from '../../../../../shared/native-chat/input/commands/native-chat-shell-run'
import type {
  NativeChatComposerHandle,
  NativeChatComposerProps
} from './native-chat-composer-types'

export const NativeChatComposer = forwardRef<NativeChatComposerHandle, NativeChatComposerProps>(
  function NativeChatComposer(props, ref): React.JSX.Element {
    const compact = props.structuredTransport?.compact
    const compactControl = useMemo(() => (compact ? { compact } : {}), [compact])
    const runShell = props.structuredTransport?.runShell
    const [shellResult, setShellResult] = useState<NativeChatShellExecution | null>(null)
    const [shellRunning, setShellRunning] = useState(false)
    const runShellCommand = useCallback(
      async (command: string): Promise<boolean> => {
        if (!runShell) {
          return false
        }
        setShellRunning(true)
        try {
          const result = await runShell(command)
          setShellResult({ ...result, command: result.command || command })
          return result.ok
        } catch (error) {
          setShellResult({
            command,
            output: '',
            exitCode: null,
            ok: false,
            error: error instanceof Error ? error.message : String(error)
          })
          return false
        } finally {
          setShellRunning(false)
        }
      },
      [runShell]
    )
    const dismissShellResult = useCallback(() => setShellResult(null), [])
    const shellControl = useMemo(
      () => ({
        supported: runShell !== undefined,
        running: shellRunning,
        result: shellResult,
        run: runShellCommand,
        dismiss: dismissShellResult
      }),
      [runShell, shellRunning, shellResult, runShellCommand, dismissShellResult]
    )
    return (
      <NativeChatCompactContext.Provider value={compactControl}>
        <NativeChatShellContext.Provider value={shellControl}>
          <NativeChatTextAttachmentScope enabled>
            <NativeChatComposerPane {...props} ref={ref} />
          </NativeChatTextAttachmentScope>
        </NativeChatShellContext.Provider>
      </NativeChatCompactContext.Provider>
    )
  }
)
