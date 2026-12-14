import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

export type DaemonPtyCwdClass =
  | 'documents'
  | 'desktop'
  | 'downloads'
  | 'other-home'
  | 'outside-home'

export function isMacTccFolderClass(cwdClass: DaemonPtyCwdClass): boolean {
  return cwdClass === 'documents' || cwdClass === 'desktop' || cwdClass === 'downloads'
}

/** Use the same macOS folder phrase in toast and remedy so they read as one notice. */
export function macFolderAccessFolderName(
  cwdClass: DaemonPtyCwdClass,
  t: Translate = translate
): string {
  switch (cwdClass) {
    case 'documents':
      return t('auto.components.shared.macFolderAccessFolderName.documents', 'Documents folder')
    case 'desktop':
      return t('auto.components.shared.macFolderAccessFolderName.desktop', 'Desktop folder')
    case 'downloads':
      return t('auto.components.shared.macFolderAccessFolderName.downloads', 'Downloads folder')
    case 'other-home':
    case 'outside-home':
      return t('auto.components.shared.macFolderAccessFolderName.workspace', 'workspace folder')
  }
}
