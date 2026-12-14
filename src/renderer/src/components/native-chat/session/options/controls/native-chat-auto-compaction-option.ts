import { translate } from '@/i18n/i18n'
import type { SessionOptionDescriptor } from '../../../../../../../shared/native-chat/input/native-chat-session-options'

/** Backend contract: `AgentSessionOptionsResult.autoCompactionEnabled` (or `current.autoCompactionEnabled`). */
export function readPiAutoCompactionEnabled(result: unknown): boolean | undefined {
  if (typeof result !== 'object' || result === null) {
    return undefined
  }
  if ('autoCompactionEnabled' in result) {
    return typeof result.autoCompactionEnabled === 'boolean'
      ? result.autoCompactionEnabled
      : undefined
  }
  if ('current' in result && typeof result.current === 'object' && result.current !== null) {
    if (
      'autoCompactionEnabled' in result.current &&
      typeof result.current.autoCompactionEnabled === 'boolean'
    ) {
      return result.current.autoCompactionEnabled
    }
  }
  return undefined
}

/** Surface Pi's autoCompactionEnabled as a settled switch row when the host reports it. */
export function withPiAutoCompactionOption(
  snapshot: SessionOptionDescriptor[],
  enabled: boolean | undefined
): SessionOptionDescriptor[] {
  if (typeof enabled !== 'boolean') {
    return snapshot
  }
  const descriptor: SessionOptionDescriptor = {
    id: 'autoCompaction',
    label: translate('components.native-chat.composer.autoCompaction', 'Auto-compaction'),
    description: translate(
      'components.native-chat.composer.autoCompactionDescription',
      'Automatically compact the conversation when context fills'
    ),
    category: 'model_config',
    kind: { type: 'boolean', currentValue: enabled },
    valueSource: 'reported',
    transport: 'agent-session',
    settable: true
  }
  return [...snapshot.filter((entry) => entry.id !== descriptor.id), descriptor]
}
