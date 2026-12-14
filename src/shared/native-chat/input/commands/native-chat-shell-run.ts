import { isShellCommandDraft, shellCommandFromDraft } from './native-chat-shell-command'

export type NativeChatShellExecution = {
  command: string
  output: string
  exitCode: number | null
  ok: boolean
  error?: string
}

/** Pure shell-mode plan shared by structured and PTY sends; null keeps ordinary chat sends untouched. */
export function planNativeChatShellSend(draft: string): {
  command: string
  display: string
} | null {
  if (!isShellCommandDraft(draft)) {
    return null
  }
  const command = shellCommandFromDraft(draft)
  return command ? { command, display: `!${command}` } : null
}
