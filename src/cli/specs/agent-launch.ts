import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

export const AGENT_LAUNCH_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['agent', 'launch'],
    summary: 'Start Pi in an existing workspace',
    usage:
      'pih agent launch --agent <id> [--worktree <selector>] [--prompt <text>] [--model <id>] [--effort <level>] [--surface chat|terminal] [--focus] [--retry-launch <operationId>] [--json]',
    allowedFlags: [
      ...GLOBAL_FLAGS,
      'agent',
      'worktree',
      'prompt',
      'model',
      'effort',
      'surface',
      'focus',
      'retry-launch'
    ],
    notes: [
      'Starts Pi the way a new Pi tab does: as a chat when your Chat | CLI choice for Pi is Chat and the host supports it, otherwise as a terminal. The result says which (`outcome.kind`) and why (`receipt.detail`).',
      '--surface chat|terminal picks for this launch instead of your setting. --surface terminal always runs the Pi CLI; --surface chat is refused when Pih can establish before starting anything that Pi cannot open as a chat there. If support cannot be checked, the launch can fall back to a terminal. If chat becomes unavailable after creating a workspace, Pih keeps the workspace, setup and default tabs, then opens a terminal; the receipt explains the fallback.',
      '--worktree defaults to the native folder workspace or worktree containing the current directory. For a new checkout with its agent, use `pih worktree create --agent`.',
      "--model takes a Pi `provider/id` model and --effort maps to Pi's `--thinking` level (off, minimal, low, medium, high, xhigh, max); --effort requires --model.",
      'The tab opens without switching focus; pass --focus to switch to it.',
      'If the launch reply is lost, re-issue the same command from the same directory on the same host with --retry-launch <operationId> from the error. Never retry as a fresh launch; older hosts require inspecting the workspace first.'
    ],
    examples: [
      'pih agent launch --agent pi --json',
      'pih agent launch --agent pi --model provider/id --effort high --prompt "Write the design doc" --json',
      'pih agent launch --agent pi --worktree path:/projects/myapp --focus'
    ]
  },
  {
    path: ['agent', 'installed'],
    summary: 'List the Pi CLI installed on this host, with the IDs --agent takes',
    usage: 'pih agent installed [--worktree <selector>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'worktree'],
    notes: [
      "Lists the Pi CLI Pih detects on the host that can start: a disabled entry in Settings → Agents is left out, and a custom command set up there is included. Each `id` is what `pih agent launch --agent` and `pih worktree create --agent` take; `default` marks the user's default Pi agent.",
      'This lists installed agent CLIs, not running agents; use `pih agent list` for those.',
      '--worktree checks where that workspace runs agents, such as its SSH host or WSL distro. A stopped WSL distro is not started to check.'
    ],
    examples: ['pih agent installed --json', 'pih agent installed --worktree active']
  },
  {
    path: ['agent', 'models'],
    summary: 'List the provider model IDs Pi can use at launch',
    usage: 'pih agent models --agent <id> [--worktree <selector>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'agent', 'worktree'],
    notes: [
      'Use a listed model ID with --model in `pih agent launch` or `pih orchestration worker-start`. Find agent IDs with `pih agent installed`.',
      'Pass --worktree to read the catalog where that workspace runs Pi. A Pih terminal uses its caller workspace by default. Other shells and explicitly selected remote servers use the connected host catalog.',
      'On the first query, Pih waits for the provider to list models. Some providers open a temporary discovery session. JSON includes result.models[].id, the catalog origin and its timestamp.'
    ],
    examples: [
      'pih agent models --agent pi --json',
      'pih agent models --agent pi --worktree current'
    ]
  }
]
