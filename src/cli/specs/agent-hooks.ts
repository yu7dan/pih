import type { CommandSpec } from '../discovery/command-spec'
import { LOCAL_COMMAND_FLAGS } from '../arguments/args'

export const AGENT_HOOK_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['agent', 'hooks', 'status'],
    summary: 'Show whether Pih-managed agent status hooks are enabled',
    usage: 'pih agent hooks status [--json]',
    allowedFlags: [...LOCAL_COMMAND_FLAGS],
    examples: ['pih agent hooks status', 'pih agent hooks status --json']
  },
  {
    path: ['agent', 'hooks', 'off'],
    summary: 'Disable Pih-managed agent status hooks and remove local hook entries',
    usage: 'pih agent hooks off [--json]',
    allowedFlags: [...LOCAL_COMMAND_FLAGS],
    examples: ['pih agent hooks off']
  },
  {
    path: ['agent', 'hooks', 'on'],
    summary: 'Enable Pih-managed agent status hooks',
    usage: 'pih agent hooks on [--json]',
    allowedFlags: [...LOCAL_COMMAND_FLAGS],
    examples: ['pih agent hooks on']
  }
]
