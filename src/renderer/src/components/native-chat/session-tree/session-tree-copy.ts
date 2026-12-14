import { translate } from '@/i18n/i18n'
import type { SessionTreeActionKind, SessionTreeEntryKind } from './session-tree-types'

export function sessionTreeKindLabel(kind: SessionTreeEntryKind): string {
  switch (kind) {
    case 'user':
      return translate('components.native-chat.sessionTree.kind.user', 'You')
    case 'assistant':
      return translate('components.native-chat.sessionTree.kind.assistant', 'Assistant')
    case 'tool':
      return translate('components.native-chat.sessionTree.kind.tool', 'Tool result')
    case 'system':
      return translate('components.native-chat.sessionTree.kind.system', 'System')
    case 'model':
      return translate('components.native-chat.sessionTree.kind.model', 'Model change')
    case 'thinking':
      return translate('components.native-chat.sessionTree.kind.thinking', 'Thinking level')
    case 'compaction':
      return translate('components.native-chat.sessionTree.kind.compaction', 'Compaction')
    case 'branch-summary':
      return translate('components.native-chat.sessionTree.kind.branchSummary', 'Branch summary')
    case 'custom':
      return translate('components.native-chat.sessionTree.kind.custom', 'Custom')
    case 'info':
      return translate('components.native-chat.sessionTree.kind.info', 'Session info')
    default:
      return translate('components.native-chat.sessionTree.kind.other', 'Entry')
  }
}

export function sessionTreeActionLabel(kind: SessionTreeActionKind): string {
  switch (kind) {
    case 'selectLeaf':
      return translate('components.native-chat.sessionTree.action.switch', 'Switch to this branch')
    case 'fork':
      return translate('components.native-chat.sessionTree.action.fork', 'Fork from here')
    case 'rewind':
      return translate('components.native-chat.sessionTree.action.rewind', 'Rewind to here')
    case 'setLabel':
      return translate('components.native-chat.sessionTree.action.label', 'Label')
  }
}

export function sessionTreeUnsupportedActionHint(kind: SessionTreeActionKind): string {
  switch (kind) {
    case 'selectLeaf':
      return translate(
        'components.native-chat.sessionTree.unsupported.switch',
        'Switching branches needs a newer Pi.'
      )
    case 'fork':
      return translate(
        'components.native-chat.sessionTree.unsupported.fork',
        'Forking from an entry needs a newer Pi.'
      )
    case 'rewind':
      return translate(
        'components.native-chat.sessionTree.unsupported.rewind',
        'Rewinding from the tree needs a newer Pi.'
      )
    case 'setLabel':
      return translate(
        'components.native-chat.sessionTree.unsupported.label',
        'Labels and bookmarks need a newer Pi.'
      )
  }
}
