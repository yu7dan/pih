import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { WORKSPACE_SOURCE_VALUES } from '../../workspace/creation/workspace-source'

export const AGENT_KIND_VALUES = [
  'claude-code',
  'claude-agent-teams',
  'codebuddy',
  'openclaude',
  'codex',
  'autohand',
  'opencode',
  'opencode2',
  'mimo-code',
  'minimax-code',
  'pi',
  'omp',
  'prime-agent',
  'qoder',
  'qoder-cn',
  'gemini',
  'antigravity',
  'aider',
  'goose',
  'amp',
  'kilo',
  'kiro',
  'crush',
  'aug',
  'cline',
  'codebuff',
  'freebuff',
  'command-code',
  'continue',
  'cursor',
  'droid',
  'kimi',
  'mistral-vibe',
  'qwen-code',
  'rovo',
  'hermes',
  'openclaw',
  'copilot',
  'grok',
  'devin',
  'ante',
  'jcode',
  'trae',
  'muse',
  'dsh',
  'reasonix',
  'zcode',
  'other'
] as const
export const agentKindSchema = lazyZodSchema(() => z.enum(AGENT_KIND_VALUES))
export type AgentKind = z.infer<typeof agentKindSchema>

export const launchSourceSchema = lazyZodSchema(() =>
  z.enum([
    'command_palette',
    'sidebar',
    'quick_command',
    'tab_bar_quick_launch',
    'task_page',
    'new_workspace_composer',
    'workspace_jump_palette',
    'shortcut',
    'onboarding',
    'diff_notes_send',
    'notes_send',
    'conflict_resolution',
    'source_control_recovery',
    'terminal_context_menu',
    'native_chat',
    'explain_commit',
    'cli',
    'mobile',
    'orchestration',
    'unknown'
  ])
)
export type LaunchSource = z.infer<typeof launchSourceSchema>

export const requestKindSchema = lazyZodSchema(() => z.enum(['new', 'resume', 'followup']))
export type RequestKind = z.infer<typeof requestKindSchema>

export const workspaceSourceSchema = lazyZodSchema(() => z.enum(WORKSPACE_SOURCE_VALUES))

export const addRepoExistingWorkspaceSourceSchema = lazyZodSchema(() =>
  z.enum([
    'local_folder_picker',
    'runtime_server_path',
    'ssh_remote_path',
    'clone_url',
    'create_project'
  ])
)
export type AddRepoExistingWorkspaceSource = z.infer<typeof addRepoExistingWorkspaceSourceSchema>

export const addRepoDefaultCheckoutHandoffSourceSchema = lazyZodSchema(() =>
  z.enum([
    'local_folder_picker',
    'runtime_server_path',
    'ssh_remote_path',
    'clone_url',
    'create_project',
    'onboarding_open_folder',
    'onboarding_clone_url',
    'project_added_compat'
  ])
)
export type AddRepoDefaultCheckoutHandoffSource = z.infer<
  typeof addRepoDefaultCheckoutHandoffSourceSchema
>
