import type { PluginSources, MaterializePiResult } from '../installation/plugin-sources'
// Install remotely because host paths and Electron services are unavailable to the relay.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { safeRemoveOverlay } from '../../../main/pty/scrollback/overlay-mirror'
import type { PiAgentKind } from '../../../shared/agent-launch/catalog/pi-agent-kind'

const RELAY_HOOKS_DIR = '.orca-relay'
const PI_OVERLAY_SUBDIR = 'pi-overlays'
const PI_EXTENSION_FILE = 'orca-agent-status.ts'
const PI_AGENT_SUBDIR = 'agent'
const ORCA_MANAGED_EXTENSION_MARKER = '@orca-managed-pi-extension'

function withOrcaManagedPiExtensionMarker(source: string): string {
  return source.includes(ORCA_MANAGED_EXTENSION_MARKER)
    ? source
    : `// ${ORCA_MANAGED_EXTENSION_MARKER}\n${source}`
}

function safeDirName(input: string): string {
  return createHash('sha256').update(input).digest('hex').slice(0, 32)
}

function isUsableId(id: string): boolean {
  return typeof id === 'string' && id.length > 0 && id.length <= 1024
}

export class PluginOverlayManager {
  private piExtensionSource: string | null = null
  private homeDir: string
  private piRoot: string

  constructor(opts?: { homeDir?: string }) {
    const home = opts?.homeDir ?? homedir()
    this.homeDir = home
    this.piRoot = join(home, RELAY_HOOKS_DIR, PI_OVERLAY_SUBDIR)
  }

  setSources(sources: PluginSources): void {
    if (typeof sources.piExtensionSource === 'string') {
      this.piExtensionSource = withOrcaManagedPiExtensionMarker(sources.piExtensionSource)
    }
  }

  hasPiSource(kind?: PiAgentKind): boolean {
    return (kind === undefined || kind === 'pi') && this.piExtensionSource !== null
  }

  private canOverwritePiExtension(path: string): boolean {
    try {
      return readFileSync(path, 'utf8').includes(ORCA_MANAGED_EXTENSION_MARKER)
    } catch {
      return true
    }
  }

  materializePi(
    id: string,
    existingAgentDir: string | undefined,
    _kind: PiAgentKind = 'pi',
    options?: { materializeDefaultHome?: boolean }
  ): MaterializePiResult | null {
    if (!this.piExtensionSource || !isUsableId(id)) {
      return null
    }
    try {
      const sourceAgentDir = existingAgentDir ?? join(this.homeDir, '.pi', PI_AGENT_SUBDIR)
      if (existingAgentDir && !existsSync(existingAgentDir)) {
        return null
      }
      if (
        !existingAgentDir &&
        options?.materializeDefaultHome === false &&
        !existsSync(sourceAgentDir)
      ) {
        return null
      }
      const extensionsDir = join(sourceAgentDir, 'extensions')
      mkdirSync(extensionsDir, { recursive: true })
      const extensionPath = join(extensionsDir, PI_EXTENSION_FILE)
      if (!this.canOverwritePiExtension(extensionPath)) {
        return null
      }
      writeFileSync(extensionPath, this.piExtensionSource)
      return { sourceAgentDir, statusExtensionPath: extensionPath }
    } catch (err) {
      process.stderr.write(
        `[plugin-overlay] failed to install pi extension: ${err instanceof Error ? err.message : String(err)}\n`
      )
      return null
    }
  }

  clearOverlay(id: string): void {
    if (!isUsableId(id)) {
      return
    }
    try {
      safeRemoveOverlay(join(this.piRoot, safeDirName(id)), this.piRoot)
    } catch (err) {
      process.stderr.write(
        `[plugin-overlay] failed to remove overlay dir: ${err instanceof Error ? err.message : String(err)}\n`
      )
    }
  }
}
