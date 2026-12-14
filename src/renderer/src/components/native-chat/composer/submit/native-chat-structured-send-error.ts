import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { formatAgentTypeLabel } from '../../../../../../shared/agent-status/presentation/agent-type-label'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import { MAX_SKILL_REFS } from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-message-params'
import { SkillRefLimitError } from '../../../../../../shared/agent-session/requests/structured-agent-session-send-mutation'
import type { AgentType } from '../../../../../../shared/agent-status/contracts/agent-status-types'
import { translate } from '@/i18n/i18n'
import { nativeChatNoticeFromError } from '../controls/native-chat-composer-notice'
import { agentSessionWriteNoticeText } from '../../messages/notices/agent-session-write-notice-text'

/** Turn a rejected structured send into the composer notice, preserving skill-limit copy. */
export function nativeChatStructuredSendErrorNotice(
  error: unknown,
  agent: AgentType,
  hostCommand: boolean
) {
  return nativeChatNoticeFromError(
    error,
    error instanceof SkillRefLimitError
      ? translate(
          'components.native-chat.composer.tooManySkills',
          'Your message was not sent to {{agent}}. Keep at most {{limit}} selected skill files and try again.',
          {
            agent: isTuiAgent(agent) ? getAgentLabel(agent) : formatAgentTypeLabel(agent),
            limit: MAX_SKILL_REFS
          }
        )
      : agentSessionWriteNoticeText([hostCommand ? 'notDoneCommand' : 'notDoneSend'])
  )
}
