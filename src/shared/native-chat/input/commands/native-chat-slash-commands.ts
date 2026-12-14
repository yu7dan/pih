// Share pure slash-command data across desktop/mobile without DOM/RN dependencies or mirrored catalogs.

import type { AgentSessionSlashCommand } from '../../../agent-session/agent-session-wire'
import type { AgentType } from '../../../agent-status/contracts/agent-status-types'

/** Terminal replies: composer answers locally without sending; transcript surfaces an agent-written row; absent means terminal/effect-only feedback. */
export type NativeChatCommandReply = 'composer' | 'transcript'

export type SlashCommandSuggestion = {
  /** The command token without its leading slash, e.g. `clear`. */
  name: string
  /** Optional one-line description for the suggestion row. */
  description?: string
  /** Provider-authored argument sketch, e.g. `<objective>`. */
  argumentHint?: string
  /** Other lowercase names the picker finds it by, matched like the name in every language. */
  aliases?: readonly string[]
  kindUnspecified?: true
  builtin?: true
  /** Declared only on curated rows; a surface that cannot show the reply drops the row. */
  reply?: NativeChatCommandReply
  /** The desktop chat runs it itself: it hides an agent command of the same name, never a skill. */
  orcaOwned?: true
  /** Sent bare, it opens a TUI screen the chat cannot show, so a terminal-backed chat switches to Terminal. */
  opensInTerminal?: true
}

// Curated stable commands: CLIs provide no machine-readable catalog.

const COMMON_COMMANDS: readonly SlashCommandSuggestion[] = [
  { name: 'clear', description: 'Clear the conversation' },
  { name: 'help', description: 'Show available commands' }
]

// Pi built-ins from its slash-command reference; extensions, prompt templates and skills are live-reported via get_commands.
const PI_COMMANDS: readonly SlashCommandSuggestion[] = [
  { name: 'clear', description: 'Clear the conversation' },
  {
    name: 'compact',
    description: 'Compact the conversation, optionally with instructions',
    argumentHint: '[instructions]'
  },
  { name: 'model', description: 'Select a model' },
  { name: 'thinking', description: 'Set the thinking level', argumentHint: '[level]' },
  { name: 'effort', description: 'Set the thinking level' },
  { name: 'settings', description: 'Open settings' },
  { name: 'scoped-models', description: 'Configure the models used for cycling' },
  { name: 'login', description: 'Add provider authentication', argumentHint: '[provider]' },
  { name: 'logout', description: 'Remove provider authentication' },
  { name: 'llama', description: 'Manage models on the llama.cpp router' },
  { name: 'new', description: 'Start a new session' },
  { name: 'resume', description: 'Resume another session' },
  { name: 'name', description: 'Set the session display name', argumentHint: '[name]' },
  { name: 'session', description: 'Show current session information and statistics' },
  { name: 'tree', description: 'Navigate the session tree' },
  { name: 'fork', description: 'Create a new session from an earlier message' },
  { name: 'clone', description: 'Duplicate the current session at its current position' },
  { name: 'import', description: 'Import a JSONL session', argumentHint: '<path>' },
  { name: 'copy', description: 'Copy the last assistant message' },
  { name: 'export', description: 'Export the session as HTML or JSONL', argumentHint: '[path]' },
  { name: 'share', description: 'Upload the session and return a viewer link' },
  { name: 'bug', description: 'Prepare a private bug report', argumentHint: '[description]' },
  { name: 'trust', description: 'Save a project trust decision for future sessions' },
  { name: 'mcp', description: 'Manage MCP servers' },
  {
    name: 'reload',
    description: 'Reload keybindings, extensions, skills, templates, themes and context files'
  },
  { name: 'hotkeys', description: 'Show active keyboard shortcuts' },
  { name: 'changelog', description: 'Show changelog entries' },
  { name: 'quit', description: 'Quit Pi' },
  { name: 'help', description: 'Show available commands' }
]

const COMMANDS_BY_AGENT: Partial<Record<AgentType, readonly SlashCommandSuggestion[]>> = {
  pi: PI_COMMANDS
}

/** Known slash commands for an agent, falling back to a small common set so the
 *  `/` menu is never empty for a recognized agent. */
export function getAgentSlashCommands(agent: AgentType): readonly SlashCommandSuggestion[] {
  return COMMANDS_BY_AGENT[agent] ?? COMMON_COMMANDS
}

/** Pi is the only shipped chat agent; keep its catalog available to shared pickers. */
export const PI_SLASH_COMMANDS = PI_COMMANDS

/** Known slash commands for an agent, falling back to a small common set so the
 *  `/` menu is never empty for a recognized agent. */
export function getAgentSlashCommands(agent: AgentType): readonly SlashCommandSuggestion[] {
  return COMMANDS_BY_AGENT[agent] ?? COMMON_COMMANDS
}

/** Session reports own command presence/descriptions; curated rows fill missing prose. Exclude skills into their own picker group. */
export function sessionSlashCommandSuggestions(
  agent: AgentType,
  reported: readonly AgentSessionSlashCommand[]
): readonly SlashCommandSuggestion[] {
  const described = new Map(
    getAgentSlashCommands(agent).map((command) => [command.name, command.description])
  )
  return reported
    .filter((entry) => !isSessionSkill(entry, agent))
    .map((entry) => {
      const description = entry.description ?? described.get(entry.name)
      return {
        name: entry.name,
        ...(description ? { description } : {}),
        ...(entry.argumentHint ? { argumentHint: entry.argumentHint } : {}),
        ...(entry.kindUnspecified ? { kindUnspecified: true as const } : {}),
        ...(entry.builtin ? { builtin: true as const } : {})
      }
    })
}

export type NativeChatSessionSkill = Pick<
  AgentSessionSlashCommand,
  'name' | 'description' | 'path' | 'argumentHint' | 'unavailableReason' | 'mcp'
>

function isSessionSkill(entry: AgentSessionSlashCommand, agent?: AgentType): boolean {
  return (
    entry.kind === 'skill' ||
    (agent === 'omp' && entry.name.startsWith('skill:') && entry.name.length > 'skill:'.length)
  )
}

export function sessionReportedSkills(
  reported: readonly AgentSessionSlashCommand[],
  agent?: AgentType
): readonly NativeChatSessionSkill[] {
  return reported.flatMap((entry) =>
    isSessionSkill(entry, agent)
      ? [
          {
            name: entry.name,
            ...(entry.description ? { description: entry.description } : {}),
            ...(entry.path ? { path: entry.path } : {}),
            ...(entry.argumentHint ? { argumentHint: entry.argumentHint } : {}),
            ...(entry.unavailableReason ? { unavailableReason: entry.unavailableReason } : {}),
            ...(entry.mcp ? { mcp: true as const } : {})
          }
        ]
      : []
  )
}

/** Slash drafts are TUI controls; suppress optimistic user bubbles for them. */
export function isSlashCommandDraft(draft: string): boolean {
  return draft.trimStart().startsWith('/')
}

/** Case-insensitive prefix matching; empty query opens the full command list. */
export function filterSlashCommands(
  commands: readonly SlashCommandSuggestion[],
  query: string
): SlashCommandSuggestion[] {
  const normalized = query.toLowerCase()
  if (normalized === '') {
    return [...commands]
  }
  return commands.filter((command) => command.name.toLowerCase().startsWith(normalized))
}

/** Tab completion keeps a trailing argument space. */
export function applySlashSuggestion(command: SlashCommandSuggestion): string {
  return `/${command.name} `
}

/** Enter dispatch omits the trailing completion space. */
export function slashCommandDispatchText(command: SlashCommandSuggestion): string {
  return `/${command.name}`
}

export type NativeChatSendClassification = 'chat' | 'command' | 'unknown-token'

export function classifyNativeChatSend(
  draft: string,
  commands: readonly SlashCommandSuggestion[],
  pickerSkillOriginToken: string | null,
  skillPrefix: '/' | '$' | null
): NativeChatSendClassification {
  // TUIs dispatch only line-leading tokens; trimming whitespace would claim commands the agent received as prose.
  const firstToken = draft.split(/\s/, 1)[0] ?? ''
  if (pickerSkillOriginToken && firstToken === pickerSkillOriginToken) {
    return 'chat'
  }
  if (commands.some((command) => firstToken === `/${command.name}`)) {
    return 'command'
  }
  if (firstToken.startsWith('/')) {
    return 'unknown-token'
  }
  // $ is Codex grammar only; other agents’ $PATH-like tokens remain prose with bubbles/attachments.
  if (skillPrefix === '$' && firstToken.startsWith('$')) {
    return 'unknown-token'
  }
  return 'chat'
}
