import {
  COMPLETED_SETUP_GUIDE_PROGRESS,
  type SetupGuideProgress
} from './setup-guide-progress-types'

export function useSetupGuideProgress(
  _shouldRefreshCoreState: boolean,
  _orchestrationSkillInstalled: boolean,
  _browserUseSkillInstalled: boolean
): SetupGuideProgress {
  return COMPLETED_SETUP_GUIDE_PROGRESS
}
