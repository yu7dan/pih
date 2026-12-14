import { readFile, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { ORCA_PI_AGENT_STATUS_EXTENSION_FILE } from '../../pi/managed-extensions/agent-status/agent-status-extension-source'
import { ORCA_PI_PREFILL_EXTENSION_FILE } from '../../pi/managed-extensions/prefill-extension-source'
import { ORCA_PI_EXTENSION_FILE } from '../../pi/managed-extensions/titlebar-extension-source'

/** Pi loads Orca's status code as extension files, outside the hook registry. */
export type PluginHookAgent = 'pi'

export type PluginHookFiles = { agent: PluginHookAgent; paths: string[] }

export type PluginHookRemoval = PluginHookFiles & { error: string | null }

type Locations = { homeDir?: string; openCodeConfigDir?: string }

const PI_MARKER = '@orca-managed-pi-extension'
const PI_EXTENSION_FILES = [
  ORCA_PI_EXTENSION_FILE,
  ORCA_PI_PREFILL_EXTENSION_FILE,
  ORCA_PI_AGENT_STATUS_EXTENSION_FILE
]

async function hasMarker(path: string, marker: string): Promise<boolean> {
  try {
    return (await readFile(path, 'utf8')).includes(marker)
  } catch {
    return false
  }
}

async function withMarker(paths: string[], marker: string): Promise<string[]> {
  const marked = await Promise.all(paths.map((path) => hasMarker(path, marker)))
  return paths.filter((_, index) => marked[index])
}

/** Only files carrying Orca's marker; a user's file with the same name is never listed. */
export async function findPluginHookFiles(locations: Locations = {}): Promise<PluginHookFiles[]> {
  const home = locations.homeDir ?? homedir()
  const paths = await withMarker(
    PI_EXTENSION_FILES.map((file) => join(home, '.pi', 'agent', 'extensions', file)),
    PI_MARKER
  )
  return paths.length > 0 ? [{ agent: 'pi', paths }] : []
}

export async function removePluginHookFiles(
  options: Locations & { agents?: readonly string[] } = {}
): Promise<PluginHookRemoval[]> {
  const allowed = options.agents ? new Set(options.agents) : null
  const found = (await findPluginHookFiles(options)).filter(
    (entry) => allowed === null || allowed.has(entry.agent)
  )
  return Promise.all(
    found.map(async (entry) => {
      try {
        for (const path of entry.paths) {
          await unlink(path)
        }
        return { ...entry, error: null }
      } catch (error) {
        return { ...entry, error: error instanceof Error ? error.message : String(error) }
      }
    })
  )
}
