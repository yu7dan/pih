import {
  FEATURE_WALL_SETUP_STEPS,
  type FeatureWallSetupStepId
} from '../../../../shared/feature-education/explore/feature-wall-setup-steps'

export type SetupGuideProgress = {
  ready: boolean
  stepDone: Record<FeatureWallSetupStepId, boolean>
  coreDoneCount: number
  coreTotal: number
}

const COMPLETED_STEP_DONE = Object.fromEntries(
  FEATURE_WALL_SETUP_STEPS.map((step) => [step.id, true])
) as Record<FeatureWallSetupStepId, boolean>

export const COMPLETED_SETUP_GUIDE_PROGRESS: SetupGuideProgress = {
  ready: true,
  stepDone: COMPLETED_STEP_DONE,
  coreDoneCount: FEATURE_WALL_SETUP_STEPS.length,
  coreTotal: FEATURE_WALL_SETUP_STEPS.length
}
