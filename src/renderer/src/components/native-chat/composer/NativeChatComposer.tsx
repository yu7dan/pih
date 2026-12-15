import { NativeChatTextAttachmentScope } from '../media/text/NativeChatTextAttachments'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
    const abortShell = props.structuredTransport?.abortShell
    const shellStatus = props.structuredTransport?.shellStatus
    const [shellResult, setShellResult] = useState<NativeChatShellExecution | null>(null)
    const [shellRunning, setShellRunning] = useState(false)
    const [shellStartedAt, setShellStartedAt] = useState<number | null>(null)
    const [shellFinishedAt, setShellFinishedAt] = useState<number | null>(null)
    const [shellCancelled, setShellCancelled] = useState(false)
    const shellRunSeq = useRef(0)
    useEffect(
      () => () => {
        shellRunSeq.current += 1
      },
      []
    )
    useEffect(() => {
      if (!shellRunning || !shellStatus) {
        return
      }
      let disposed = false
      const poll = async (): Promise<void> => {
        try {
          const status = await shellStatus()
          if (disposed || !status || typeof status.output !== 'string') {
            return
          }
          setShellResult((previous) =>
            previous && previous.output !== status.output
              ? { ...previous, output: status.output }
              : previous
          )
        } catch {
          /* live output is best-effort; the final result still lands below */
        }
      }
      const stopPolling = installWindowVisibilityInterval({
        run: () => void poll(),
        intervalMs: 350
      })
      return () => {
        disposed = true
        stopPolling()
      }
    }, [shellRunning, shellStatus])
    const runShellCommand = useCallback(
      async (command: string): Promise<boolean> => {
        if (!runShell) {
          return false
        }
        const seq = ++shellRunSeq.current
        setShellStartedAt(Date.now())
        setShellFinishedAt(null)
        setShellCancelled(false)
        setShellRunning(true)
        setShellResult({ command, output: '', exitCode: null, ok: false })
        try {
          const result = await runShell(command)
          if (seq !== shellRunSeq.current) {
            return result.ok
          }
          setShellResult({ ...result, command: result.command || command })
          setShellFinishedAt(Date.now())
          setShellRunning(false)
          return result.ok
        } catch (error) {
          if (seq !== shellRunSeq.current) {
            return false
          }
          setShellResult({
            command,
            output: '',
            exitCode: null,
            ok: false,
            error: error instanceof Error ? error.message : String(error)
          })
          setShellFinishedAt(Date.now())
          setShellRunning(false)
          return false
        }
      },
      [runShell]
    )
    const cancelShellCommand = useCallback(() => {
      if (!abortShell || !shellRunning) {
        return
      }
      setShellCancelled(true)
      setShellRunning(false)
      setShellFinishedAt(Date.now())
      void abortShell().catch(() => {})
    }, [abortShell, shellRunning])
    const dismissShellResult = useCallback(() => {
      shellRunSeq.current += 1
      setShellResult(null)
      setShellRunning(false)
      setShellStartedAt(null)
      setShellFinishedAt(null)
      setShellCancelled(false)
    }, [])
    const openTerminal = props.onSwitchToTerminal
    const shellControl = useMemo(
      () => ({
        supported: runShell !== undefined,
        running: shellRunning,
        result: shellResult,
        run: runShellCommand,
        dismiss: dismissShellResult,
        ...(abortShell ? { cancel: cancelShellCommand } : {}),
        ...(openTerminal
          ? { openTerminal, terminalAction: props.shellTerminalAction ?? ('open' as const) }
          : {}),
        startedAt: shellStartedAt,
        finishedAt: shellFinishedAt,
        cancelled: shellCancelled
      }),
      [
        runShell,
        shellRunning,
        shellResult,
        runShellCommand,
        dismissShellResult,
        abortShell,
        cancelShellCommand,
        openTerminal,
        props.shellTerminalAction,
        shellStartedAt,
        shellFinishedAt,
        shellCancelled
      ]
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
