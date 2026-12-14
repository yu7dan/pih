import type { OpenFile } from '@/store/slices/editor/types/open-file'

type ConflictTransport = 'local' | 'ssh' | 'runtime'

export type ExternalChangeConflictAction =
  | 'reload'
  | 'keep'
  | 'compare'
  | 'undo_reload'
  | 'save_overwrite'

export function conflictTransport(
  connectionId: string | undefined,
  runtimeEnvironmentId: string | null | undefined
): ConflictTransport {
  if (connectionId) {
    return 'ssh'
  }
  if (runtimeEnvironmentId?.trim()) {
    return 'runtime'
  }
  return 'local'
}

export function trackExternalChangeConflictShown(
  _file: Pick<OpenFile, 'mode' | 'runtimeEnvironmentId'>,
  _options: { connectionId: string | undefined; origin: 'live' | 'restore' }
): void {}

export function trackExternalChangeConflictAction(
  _file: Pick<OpenFile, 'mode' | 'worktreeId' | 'filePath' | 'runtimeEnvironmentId'>,
  _action: ExternalChangeConflictAction
): void {}
