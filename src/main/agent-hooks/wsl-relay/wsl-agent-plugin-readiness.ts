import type { AgentStatusHooksSettings } from '../../../shared/agent-hook-listener/configuration/agent-status-hooks-setting'
import type { ClaudeAgentViewSettings } from '../../../shared/agent-hook-listener/providers/claude/view/claude-agent-view'
import {
  detectExplicitPiAgentKindFromCommand,
  isPiCompatibleAgentType,
  type PiAgentKind
} from '../../../shared/agent-launch/catalog/pi-agent-kind'
import type { TuiAgent } from '../../../shared/agent-launch/catalog/tui-agent'
import { wslHookRelayManager, type WslHookRelayManager } from './wsl-hook-relay-manager'
import { blockedWslDistroForExec } from '../../wsl/discovery/wsl-background-exec-gate'

export async function awaitExplicitAgentPluginGuestReadiness(args: {
  isWsl: boolean
  distro: string | null | undefined
  codexHomePath?: string | null
  launchAgent?: TuiAgent
  launchCommand?: string
  settings?: AgentStatusHooksSettings & ClaudeAgentViewSettings
  timeoutMs?: number
  manager?: Pick<
    WslHookRelayManager,
    'ensureForDistro' | 'getGuestEndpointFilePath' | 'getGuestAgentPath'
  > &
    Partial<Pick<WslHookRelayManager, 'getClaudeAgentView'>>
}): Promise<boolean> {
  if (!args.isWsl) {
    return true
  }
  const kind: PiAgentKind | null = isPiCompatibleAgentType(args.launchAgent)
    ? args.launchAgent
    : detectExplicitPiAgentKindFromCommand(args.launchCommand)
  if (kind !== 'pi') {
    return true
  }
  const distro = args.distro ?? null
  // Ensuring the relay launches wsl.exe; a passive restore must not start a stopped distro (E9).
  if (await blockedWslDistroForExec(distro)) {
    return false
  }
  const manager = args.manager ?? wslHookRelayManager
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      manager
        .ensureForDistro(distro, args.codexHomePath, kind)
        .then(() =>
          Boolean(manager.getGuestEndpointFilePath(distro) && manager.getGuestAgentPath(distro, kind))
        ),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), args.timeoutMs ?? 10_000)
      })
    ])
  } finally {
    clearTimeout(timer)
  }
}
