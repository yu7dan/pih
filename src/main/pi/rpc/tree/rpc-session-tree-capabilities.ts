import { hasReachedAppVersion } from '../../../../shared/app-lifecycle/identity/app-version'
import { PI_RPC_BASE_MINIMUM_VERSION, PI_RPC_MINIMUM_VERSIONS } from '../launch/pi-rpc-versions'

export { PI_RPC_MINIMUM_VERSIONS }

const BASE_VERSION = PI_RPC_BASE_MINIMUM_VERSION

/** Command availability added on top of the base RPC minimum version. */
const PI_RPC_TREE_COMMAND_RELEASE_VERSIONS = {
  get_entries: '0.80.3',
  get_tree: '0.80.3',
  get_fork_messages: '0.68.0',
  fork: '0.68.0',
  clone: '0.68.0',
  switch_session: '0.68.0',
  new_session: '0.68.0',
  export_html: '0.68.0',
  set_session_name: '0.68.0',
  set_leaf: '1.7.0',
  set_label: '1.7.0'
} as const satisfies Record<PiRpcTreeCommand, string>

export const PI_RPC_TREE_COMMANDS = [
  'get_tree',
  'get_entries',
  'get_fork_messages',
  'fork',
  'clone',
  'switch_session',
  'new_session',
  'export_html',
  'set_session_name',
  'set_leaf',
  'set_label'
] as const
export type PiRpcTreeCommand = (typeof PI_RPC_TREE_COMMANDS)[number]

export const PI_RPC_TREE_COMMAND_MINIMUM_VERSIONS: Readonly<Record<PiRpcTreeCommand, string>> = {
  get_tree: effectiveMinimum('get_tree'),
  get_entries: effectiveMinimum('get_entries'),
  get_fork_messages: effectiveMinimum('get_fork_messages'),
  fork: effectiveMinimum('fork'),
  clone: effectiveMinimum('clone'),
  switch_session: effectiveMinimum('switch_session'),
  new_session: effectiveMinimum('new_session'),
  export_html: effectiveMinimum('export_html'),
  set_session_name: effectiveMinimum('set_session_name'),
  set_leaf: effectiveMinimum('set_leaf'),
  set_label: effectiveMinimum('set_label')
}

function effectiveMinimum(command: PiRpcTreeCommand): string {
  const release = PI_RPC_TREE_COMMAND_RELEASE_VERSIONS[command]
  return hasReachedAppVersion(release, BASE_VERSION) ? release : BASE_VERSION
}

export type PiRpcTreeCapabilities = {
  version: string | null
  baseRpc: boolean
  commands: Record<PiRpcTreeCommand, boolean>
  tree: boolean
  entries: boolean
  forkMessages: boolean
  fork: boolean
  clone: boolean
  switchSession: boolean
  newSession: boolean
  exportHtml: boolean
  setSessionName: boolean
  setLeaf: boolean
  selectLeaf: boolean
  setLabel: boolean
  rewind: boolean
}

/** Unknown versions fall back to the negotiated RPC minimum, never unlocking ahead of it. */
export function negotiatePiRpcTreeCapabilities(version?: string | null): PiRpcTreeCapabilities {
  const resolved = version ?? BASE_VERSION
  const commands = Object.fromEntries(
    PI_RPC_TREE_COMMANDS.map((command) => [
      command,
      hasReachedAppVersion(resolved, PI_RPC_TREE_COMMAND_MINIMUM_VERSIONS[command])
    ])
  ) as Record<PiRpcTreeCommand, boolean>
  return {
    version: version ?? null,
    baseRpc: hasReachedAppVersion(resolved, BASE_VERSION),
    commands,
    tree: commands.get_tree,
    entries: commands.get_entries,
    forkMessages: commands.get_fork_messages,
    fork: commands.fork,
    clone: commands.clone,
    switchSession: commands.switch_session,
    newSession: commands.new_session,
    exportHtml: commands.export_html,
    setSessionName: commands.set_session_name,
    setLeaf: commands.set_leaf,
    selectLeaf: commands.set_leaf,
    setLabel: commands.set_label,
    rewind: true
  }
}

export function piRpcTreeCommandSupported(
  command: PiRpcTreeCommand,
  version?: string | null
): boolean {
  return negotiatePiRpcTreeCapabilities(version).commands[command]
}
