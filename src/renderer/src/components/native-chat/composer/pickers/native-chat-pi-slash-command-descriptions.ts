import { translate } from '@/i18n/i18n'
import type { SlashCommandDescriptionCopy } from './native-chat-slash-command-descriptions'

/** Pi built-in command descriptions, keyed by command name then curated English copy. */
export const PI_SLASH_COMMAND_DESCRIPTIONS: SlashCommandDescriptionCopy = {
  compact: {
    'Compact the conversation, optionally with instructions': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.compactPi',
        'Compact the conversation, optionally with instructions'
      )
  },
  model: {
    'Select a model': () =>
      translate('components.native-chat.slashCommandDescriptions.modelSelect', 'Select a model')
  },
  thinking: {
    'Set the thinking level': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.thinking',
        'Set the thinking level'
      )
  },
  effort: {
    'Set the thinking level': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.thinking',
        'Set the thinking level'
      )
  },
  settings: {
    'Open settings': () =>
      translate('components.native-chat.slashCommandDescriptions.settings', 'Open settings')
  },
  'scoped-models': {
    'Configure the models used for cycling': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.scopedModels',
        'Configure the models used for cycling'
      )
  },
  login: {
    'Add provider authentication': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.login',
        'Add provider authentication'
      )
  },
  logout: {
    'Remove provider authentication': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.logout',
        'Remove provider authentication'
      )
  },
  llama: {
    'Manage models on the llama.cpp router': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.llama',
        'Manage models on the llama.cpp router'
      )
  },
  new: {
    'Start a new session': () =>
      translate('components.native-chat.slashCommandDescriptions.new', 'Start a new session')
  },
  resume: {
    'Resume another session': () =>
      translate('components.native-chat.slashCommandDescriptions.resume', 'Resume another session')
  },
  name: {
    'Set the session display name': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.name',
        'Set the session display name'
      )
  },
  session: {
    'Show current session information and statistics': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.session',
        'Show current session information and statistics'
      )
  },
  tree: {
    'Navigate the session tree': () =>
      translate('components.native-chat.slashCommandDescriptions.tree', 'Navigate the session tree')
  },
  fork: {
    'Create a new session from an earlier message': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.fork',
        'Create a new session from an earlier message'
      )
  },
  clone: {
    'Duplicate the current session at its current position': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.clone',
        'Duplicate the current session at its current position'
      )
  },
  import: {
    'Import a JSONL session': () =>
      translate('components.native-chat.slashCommandDescriptions.import', 'Import a JSONL session')
  },
  copy: {
    'Copy the last assistant message': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.copy',
        'Copy the last assistant message'
      )
  },
  export: {
    'Export the session as HTML or JSONL': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.export',
        'Export the session as HTML or JSONL'
      )
  },
  share: {
    'Upload the session and return a viewer link': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.share',
        'Upload the session and return a viewer link'
      )
  },
  bug: {
    'Prepare a private bug report': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.bug',
        'Prepare a private bug report'
      )
  },
  trust: {
    'Save a project trust decision for future sessions': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.trust',
        'Save a project trust decision for future sessions'
      )
  },
  mcp: {
    'Manage MCP servers': () =>
      translate('components.native-chat.slashCommandDescriptions.mcpManage', 'Manage MCP servers')
  },
  reload: {
    'Reload keybindings, extensions, skills, templates, themes and context files': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.reload',
        'Reload keybindings, extensions, skills, templates, themes and context files'
      )
  },
  hotkeys: {
    'Show active keyboard shortcuts': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.hotkeys',
        'Show active keyboard shortcuts'
      )
  },
  changelog: {
    'Show changelog entries': () =>
      translate(
        'components.native-chat.slashCommandDescriptions.changelog',
        'Show changelog entries'
      )
  },
  quit: {
    'Quit Pi': () => translate('components.native-chat.slashCommandDescriptions.quit', 'Quit Pi')
  }
}
