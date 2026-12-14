import { useCallback, useEffect, useRef, useState } from 'react'
import type { AgentType } from '../../../../../../../shared/agent-status/contracts/agent-status-types'
import { emitNativeChatMessageSent } from '@/components/native-chat/telemetry/native-chat-telemetry'
import {
  nativeChatComposerTargetIsRemote,
  type NativeChatResolvedTarget
} from '../../../composer/submit/native-chat-composer-target'
import { sendNativeChatMessage } from '../../terminal/send/native-chat-runtime-send'
import { resolveNativeChatInputLineSend } from '../../../drafts/native-chat-launch-draft-send'
import {
  cancelNativeChatPtySends,
  waitForNativeChatPtyIdle
} from '../../terminal/send/native-chat-pty-send-queue'
import type { NativeChatSessionOptionDispatchCommand } from '../../../../../../../shared/native-chat/input/session-options/native-chat-session-option-dispatch'
import { translate } from '@/i18n/i18n'

export function useNativeChatSessionOptionCommand(args: {
  agent: AgentType
  disabled: boolean
  onSlashCommand?: (command: string) => void
  onSubmitted?: () => void
  resolveTarget: () => NativeChatResolvedTarget | null
  /** The user's text on the agent's input line: '' when empty, null when unreadable. */
  readTerminalDraft?: () => string | null
}): { dispatch: NativeChatSessionOptionDispatchCommand; isDispatching: boolean } {
  const { agent, disabled, onSlashCommand, onSubmitted, readTerminalDraft, resolveTarget } = args
  const mountedRef = useRef(true)
  const activeSendsRef = useRef(new Set<AbortController>())
  // Block composer sends until option-command writes finish to prevent interleaved PTY input.
  const [isDispatching, setIsDispatching] = useState(false)

  useEffect(() => {
    mountedRef.current = true
    const sends = activeSendsRef.current
    return () => {
      mountedRef.current = false
      for (const send of sends) {
        send.abort()
      }
      sends.clear()
    }
  }, [])

  const dispatch = useCallback(
    async (command) => {
      const target = resolveTarget()
      if (!target || disabled) {
        throw new Error(
          translate(
            'components.native-chat.sessionOption.noLiveTerminal',
            'No live terminal is available.'
          )
        )
      }
      onSubmitted?.()
      const sendController = new AbortController()
      activeSendsRef.current.add(sendController)
      setIsDispatching(true)
      try {
        // Drain delayed chat Enter/Ctrl+U before typing so they cannot join the option command.
        cancelNativeChatPtySends(target.ptyId)
        await waitForNativeChatPtyIdle(target.ptyId)
        if (!mountedRef.current || sendController.signal.aborted) {
          throw new Error(
            translate(
              'components.native-chat.sessionOption.commandCanceled',
              'Chat UI command was canceled because the composer closed.'
            )
          )
        }
        const accepted = await sendNativeChatCommandAsMessage(
          target.ptyId,
          command,
          sendController.signal,
          readTerminalDraft
        )
        if (!accepted) {
          throw new Error(
            translate(
              'components.native-chat.sessionOption.commandRejected',
              'The terminal did not accept the command.'
            )
          )
        }
        onSlashCommand?.(command.trim())
        emitNativeChatMessageSent({
          agent,
          runtime: nativeChatComposerTargetIsRemote(target.ptyId) ? 'remote' : 'local'
        })
      } finally {
        activeSendsRef.current.delete(sendController)
        setIsDispatching(activeSendsRef.current.size > 0)
      }
    },
    [agent, disabled, onSlashCommand, onSubmitted, readTerminalDraft, resolveTarget]
  )

  return { dispatch, isDispatching }
}

/** The chat message path, so the command clears unsent terminal text instead of joining it. */
async function sendNativeChatCommandAsMessage(
  ptyId: string,
  command: string,
  signal: AbortSignal,
  readTerminalDraft: (() => string | null) | undefined
): Promise<boolean> {
  const handle = sendNativeChatMessage(ptyId, command, {
    ...resolveNativeChatInputLineSend(() => readTerminalDraft?.() ?? null),
    // Selects the acknowledged writer that chat messages use; the outcome carries the result.
    onWriteRejected: () => {}
  })
  const abort = (): void => handle.cancel()
  signal.addEventListener('abort', abort, { once: true })
  try {
    return (await handle.outcome) === 'submitted'
  } finally {
    signal.removeEventListener('abort', abort)
  }
}
