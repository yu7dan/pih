import { useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store/index'
import {
  ONBOARDING_FINAL_STEP,
  ONBOARDING_FLOW_VERSION
} from '../../../../shared/onboarding/onboarding-defaults'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type { OnboardingState } from '../../../../shared/onboarding/onboarding-state-types'
import type { AgentChatPermissionMode } from '../../../../shared/agent-launch/permissions/agent-chat-permission-mode'
import type { StepId, StepNumber } from './use-onboarding-flow-types'

export async function persistStep(
  stepNumber: number,
  updates: Partial<OnboardingState> = {}
): Promise<OnboardingState> {
  return window.api.onboarding.update({
    flowVersion: ONBOARDING_FLOW_VERSION,
    lastCompletedStep: Math.max(stepNumber, -1),
    ...updates
  })
}

function notifyProgressSaveFailure(): void {
  toast.error(
    translate(
      'auto.components.onboarding.use.onboarding.flow.52acfbef51',
      'Could not save progress'
    )
  )
}

/** Pi is the single default engine on every Pih install. */
export const PI_ONBOARDING_DEFAULTS = {
  defaultTuiAgent: 'pi',
  agentDefaultSurface: 'chat'
} as const satisfies Partial<GlobalSettings>

/** Apply Yolo to chat defaults only after an explicit toggle; preserve custom modes as with agent arguments. */
export function onboardingChatPermissionSetting(
  current: AgentChatPermissionMode | undefined,
  yolo: boolean,
  chosen: boolean
): Partial<Pick<GlobalSettings, 'nativeChatPermissionMode'>> {
  return !chosen || current === 'accept-edits' || current === 'auto'
    ? {}
    : { nativeChatPermissionMode: yolo ? 'full-access' : 'ask' }
}

export function buildCompletedOnboardingNotificationSettings(
  notifications: GlobalSettings['notifications']
): GlobalSettings['notifications'] {
  return {
    ...notifications,
    enabled: true,
    agentTaskComplete: true,
    agentNeedsInput: true,
    terminalBell: true
  }
}

type CloseWithDeps = {
  onOnboardingChange: (state: OnboardingState) => void
  startTimeRef: { current: number }
  setError: (msg: string | null) => void
}

export type DismissedExtras = {
  advancedVia: 'button' | 'keyboard'
  durationMs: number
}

export function trackOnboardingDismissed(
  _lastStepReached: StepNumber,
  _dismissedExtras?: DismissedExtras
): void {}

export function useCloseWith({ onOnboardingChange, setError }: CloseWithDeps) {
  // First close wins across completion/dismissal during persistence, preventing duplicate writes.
  const closedRef = useRef(false)
  return useCallback(
    async (
      outcome: 'completed' | 'dismissed',
      _lastStepReached: StepNumber,
      _completedPath?: 'add_project_modal' | 'workspace',
      _dismissedExtras?: DismissedExtras
    ): Promise<boolean> => {
      if (closedRef.current) {
        return false
      }
      closedRef.current = true
      let nextState: OnboardingState
      try {
        nextState = await window.api.onboarding.update({
          flowVersion: ONBOARDING_FLOW_VERSION,
          closedAt: Date.now(),
          outcome,
          lastCompletedStep: outcome === 'completed' ? ONBOARDING_FINAL_STEP : -1,
          checklist: { dismissed: outcome === 'dismissed' }
        })
      } catch (err) {
        // A failed write did not close onboarding; release the latch for retry.
        closedRef.current = false
        setError(err instanceof Error ? err.message : String(err))
        notifyProgressSaveFailure()
        return false
      }
      onOnboardingChange(nextState)
      return true
    },
    [onOnboardingChange, setError]
  )
}

type PersistCurrentStepDeps = {
  currentStepId: StepId
  theme: GlobalSettings['theme']
  settings: GlobalSettings | null
  updateSettings: (updates: Partial<GlobalSettings>) => Promise<void> | void
  onboardingChecklist: OnboardingState['checklist']
  onOnboardingChange: (state: OnboardingState) => void
  setError: (msg: string | null) => void
}

export type PersistCurrentStepResult = {
  ok: boolean
}

export function usePersistCurrentStep({
  currentStepId,
  theme,
  settings,
  updateSettings,
  onboardingChecklist,
  onOnboardingChange,
  setError
}: PersistCurrentStepDeps) {
  return useCallback(async (): Promise<PersistCurrentStepResult> => {
    if (!settings) {
      return { ok: false }
    }
    try {
      if (currentStepId === 'welcome') {
        onOnboardingChange(await persistStep(1))
        return { ok: true }
      }
      if (currentStepId === 'theme') {
        await updateSettings({ theme })
        onOnboardingChange(await persistStep(2))
        return { ok: true }
      }
      if (currentStepId === 'notifications') {
        await updateSettings({
          ...PI_ONBOARDING_DEFAULTS,
          notifications: buildCompletedOnboardingNotificationSettings(settings.notifications)
        })
        onOnboardingChange(
          await persistStep(ONBOARDING_FINAL_STEP, {
            checklist: { ...onboardingChecklist, choseAgent: true }
          })
        )
        useAppStore.getState().recordFeatureInteraction('notifications')
        return { ok: true }
      }
      return { ok: false }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      notifyProgressSaveFailure()
      return { ok: false }
    }
  }, [
    currentStepId,
    onboardingChecklist,
    onOnboardingChange,
    settings,
    theme,
    updateSettings,
    setError
  ])
}
