import type { WorktreeCardStyle } from '@/store/appearance/worktree-card-style'

export type WorktreeCardStyleChangeSource = 'settings' | 'options_menu' | 'intro_notice' | 'intro_note'
type WorktreeCardsIntroAction = 'shown' | 'flipped' | 'kept' | 'dismissed'
export type WorktreeCardsIntroFromStyle = 'classic' | 'v1' | 'v2'
type TelemetryWorktreeCardStyle = 'classic' | 'v1' | 'v2'

export function trackWorktreeCardsIntroAction(
  _action: WorktreeCardsIntroAction,
  _switchPosition: TelemetryWorktreeCardStyle,
  _fromStyle: WorktreeCardsIntroFromStyle
): void {}

export function trackWorktreeCardStyleChanged(
  _style: WorktreeCardStyle,
  _source: WorktreeCardStyleChangeSource
): void {}
