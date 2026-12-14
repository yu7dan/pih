import { translate } from '@/i18n/i18n'
import { planNativeChatShellSend } from '../../../../../../shared/native-chat/input/commands/native-chat-shell-run'
import type { NativeChatComposerImageAttachment } from '../../attachments/chips/native-chat-image-attachment'
import type { NativeChatShellControl } from '../controls/native-chat-shell-context'
import type { NativeChatStructuredComposerTransport } from './native-chat-structured-composer-transport'

/** Structured shell send: runs `!command` through Pi RPC bash and never reaches the model. */
export async function sendNativeChatStructuredShell(args: {
  draft: string
  attachments: readonly NativeChatComposerImageAttachment[]
  shell: NativeChatShellControl
  transport: NativeChatStructuredComposerTransport
  setDraft: (value: string) => void
  setCaret: (caret: number) => void
  clearSkillOrigin: () => void
}): Promise<boolean | null> {
  const { attachments, clearSkillOrigin, draft, setCaret, setDraft, shell, transport } = args
  const plan = planNativeChatShellSend(draft)
  if (!plan) {
    return null
  }
  if (attachments.length > 0) {
    transport.onError(
      translate(
        'components.native-chat.composer.shellAttachmentsUnsupported',
        'Remove attachments before running a shell command.'
      )
    )
    return false
  }
  if (!shell.supported) {
    transport.onError(
      translate(
        'components.native-chat.composer.shellUnavailable',
        'Shell commands are not available in this chat yet.'
      )
    )
    return false
  }
  transport.onSubmitted?.()
  const accepted = await shell.run(plan.command)
  if (!accepted) {
    transport.onError(
      translate('components.native-chat.composer.shellFailed', 'Shell command failed.')
    )
    return false
  }
  setDraft('')
  setCaret(0)
  clearSkillOrigin()
  transport.onError(null)
  return true
}
