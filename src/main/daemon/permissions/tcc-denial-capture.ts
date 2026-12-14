import type { MacTccFolderClass } from '../../../shared/diagnostics/daemon-mac-identity'
import type { DaemonEndpointIdentity } from '../protocol/daemon-hello-protocol'
import type { readTccFolderState, TccFolderState } from './tcc-denial-folder-state'

export type TccDenialCaptureStart = {
  key: string
  identity: DaemonEndpointIdentity
  cwdClass: MacTccFolderClass
  denialAtMs: number
  folderState: TccFolderState
}

export function noteHelperFolderReadable(
  _identity: DaemonEndpointIdentity | null,
  _cwdClass: MacTccFolderClass,
  _nowMs: number = Date.now()
): void {}

export async function prepareTccDenialCapture(
  _identity: DaemonEndpointIdentity | null,
  _cwdClass: MacTccFolderClass,
  _denialAtMs: number,
  _readFolderState?: typeof readTccFolderState
): Promise<TccDenialCaptureStart | null> {
  return null
}

export function releaseTccDenialCapture(_start: TccDenialCaptureStart): void {}

export async function runTccDenialCapture(_start: TccDenialCaptureStart): Promise<void> {}
