import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { createHash } from 'node:crypto'
import {
  ORCA_PI_AGENT_STATUS_EXTENSION_FILE,
  getPiAgentStatusExtensionSource
} from './agent-status/agent-status-extension-source'
import {
  ORCA_PI_PREFILL_EXTENSION_FILE,
  getPiPrefillExtensionSource
} from './prefill-extension-source'
import { ORCA_PI_EXTENSION_FILE, getPiTitlebarExtensionSource } from './titlebar-extension-source'
import { safeRemoveOverlay } from '../../pty/scrollback/overlay-mirror'
import type { PiAgentKind } from '../../../shared/agent-launch/catalog/pi-agent-kind'
import {
  LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV,
  PIH_PI_SOURCE_AGENT_DIR_ENV
} from '../../../shared/agent-launch/environment/pih-agent-env'

const PI_AGENT_SUBDIR = 'agent'
export const ORCA_MANAGED_EXTENSION_MARKER = '@orca-managed-pi-extension'

type ManagedExtensionWriteResult = 'written' | 'skipped-user-owned' | 'failed'

type PiManagedExtensionEnv = {
  extensionDir?: string
  sourceAgentDir: string
  statusExtensionPath?: string
}

const OVERLAY_ROOT_DIR_NAME: Record<PiAgentKind, string> = {
  pi: 'pi-agent-overlays'
}

const AGENT_HOME_DIR_NAME: Record<PiAgentKind, string> = {
  pi: '.pi'
}

export function getDefaultPiAgentDir(kind: PiAgentKind, _configDirName?: string): string {
  return join(homedir(), AGENT_HOME_DIR_NAME[kind], PI_AGENT_SUBDIR)
}

function toSafeOverlayDirName(ptyId: string): string {
  return createHash('sha256').update(ptyId).digest('hex').slice(0, 32)
}

export function withOrcaManagedExtensionMarker(source: string): string {
  return source.includes(ORCA_MANAGED_EXTENSION_MARKER)
    ? source
    : `// ${ORCA_MANAGED_EXTENSION_MARKER}\n${source}`
}

export class PiTitlebarExtensionService {
  private getOverlayRoot(kind: PiAgentKind): string {
    return join(getAppEnvironment().getPath('userData'), OVERLAY_ROOT_DIR_NAME[kind])
  }

  private getPtyOverlayDir(ptyId: string, kind: PiAgentKind): string {
    return join(this.getOverlayRoot(kind), toSafeOverlayDirName(ptyId))
  }

  private getLegacyOverlayDir(ptyId: string, kind: PiAgentKind): string {
    return join(this.getOverlayRoot(kind), ptyId)
  }

  private safeRemoveOverlay(overlayDir: string, kind: PiAgentKind): void {
    safeRemoveOverlay(overlayDir, this.getOverlayRoot(kind))
  }

  private writeManagedExtension(path: string, source: string): ManagedExtensionWriteResult {
    let installed: string | undefined
    try {
      installed = readFileSync(path, 'utf8')
    } catch {
      installed = undefined
    }
    if (installed === source) {
      return 'written'
    }
    if (installed !== undefined && !installed.includes(ORCA_MANAGED_EXTENSION_MARKER)) {
      return 'skipped-user-owned'
    }
    try {
      writeFileSync(path, source)
      return 'written'
    } catch {
      return 'failed'
    }
  }

  installManagedExtensions(sourceAgentDir: string, kind: PiAgentKind): PiManagedExtensionEnv {
    const extensionsDir = join(sourceAgentDir, 'extensions')
    try {
      mkdirSync(extensionsDir, { recursive: true })
    } catch {
      return { sourceAgentDir }
    }

    this.writeManagedExtension(
      join(extensionsDir, ORCA_PI_EXTENSION_FILE),
      withOrcaManagedExtensionMarker(getPiTitlebarExtensionSource(kind))
    )
    this.writeManagedExtension(
      join(extensionsDir, ORCA_PI_PREFILL_EXTENSION_FILE),
      withOrcaManagedExtensionMarker(getPiPrefillExtensionSource(kind))
    )
    const statusExtensionPath = join(extensionsDir, ORCA_PI_AGENT_STATUS_EXTENSION_FILE)
    const statusSource = withOrcaManagedExtensionMarker(getPiAgentStatusExtensionSource(kind))
    const statusResult = this.writeManagedExtension(statusExtensionPath, statusSource)

    return {
      extensionDir: extensionsDir,
      sourceAgentDir,
      statusExtensionPath: statusResult === 'written' ? statusExtensionPath : undefined
    }
  }

  buildPtyEnv(
    ptyId: string,
    existingAgentDir: string | undefined,
    kind: PiAgentKind,
    options?: { materializeDefaultHome?: boolean; configDirName?: string; cliOnPath?: boolean }
  ): Record<string, string> {
    const sourceAgentDir = existingAgentDir || getDefaultPiAgentDir(kind, options?.configDirName)
    try {
      this.safeRemoveOverlay(this.getPtyOverlayDir(ptyId, kind), kind)
      this.safeRemoveOverlay(this.getLegacyOverlayDir(ptyId, kind), kind)
    } catch {
      // Locked legacy overlays must not prevent terminal startup.
    }

    const materializeDefaultHome = options?.materializeDefaultHome !== false
    if (!materializeDefaultHome && (options?.cliOnPath === false || !existsSync(sourceAgentDir))) {
      return {}
    }

    const installed = this.installManagedExtensions(sourceAgentDir, kind)
    return {
      [PIH_PI_SOURCE_AGENT_DIR_ENV]: installed.sourceAgentDir,
      [LEGACY_ORCA_PI_SOURCE_AGENT_DIR_ENV]: installed.sourceAgentDir
    }
  }

  clearPty(ptyId: string): void {
    for (const kind of Object.keys(OVERLAY_ROOT_DIR_NAME) as PiAgentKind[]) {
      try {
        this.safeRemoveOverlay(this.getPtyOverlayDir(ptyId, kind), kind)
        this.safeRemoveOverlay(this.getLegacyOverlayDir(ptyId, kind), kind)
      } catch {
        // Windows AV/indexer locks leave harmless stale overlays; retry on the next spawn/teardown.
      }
    }
  }
}

export const piTitlebarExtensionService = new PiTitlebarExtensionService()
