import { useCallback, useRef, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { applyDocumentTheme } from '@/app-shell/appearance/document-theme'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store/index'
import { getExecutionHostIdForWorktree } from '@/lib/workspace/ownership/worktree-runtime-owner'
import { launchOnboardingCompletionAgent } from './onboarding-completion-agent-launch'
import { ONBOARDING_FINAL_STEP } from '../../../../shared/onboarding/onboarding-defaults'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type { OnboardingState } from '../../../../shared/onboarding/onboarding-state-types'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import { persistStep, type PersistCurrentStepResult } from './use-onboarding-flow-persistence'
import { STEPS, type StepNumber } from './use-onboarding-flow-types'
import { captureThemeLookSettings } from './onboarding-theme-look-settings'
import { resolveStepIndex, type TaskSourcesExitAction } from './onboarding-flow-state'

type CloseWith = (
  outcome: 'completed' | 'dismissed',
  lastStepReached: StepNumber,
  completedPath?: 'add_project_modal' | 'workspace',
  dismissedExtras?: { advancedVia: 'button' | 'keyboard'; durationMs: number }
) => Promise<boolean>

type OnboardingFlowActionsArgs = {
  canNavigate: () => boolean
  busyLabel: string | null
  setBusyLabel: Dispatch<SetStateAction<string | null>>
  setError: Dispatch<SetStateAction<string | null>>
  currentStep: (typeof STEPS)[number]
  trackCurrentStepCompleted: (advancedVia: 'button' | 'keyboard') => void
  consumeStepDurationMs: () => number
  trackTaskSourcesSnapshot: (
    exitAction: TaskSourcesExitAction,
    durationMs: number,
    advancedVia: 'button' | 'keyboard'
  ) => void
  settings: GlobalSettings | null
  persistCurrentStep: () => Promise<PersistCurrentStepResult>
  selectedWorkspaceId: string | null
  closeWith: CloseWith
  openModal: (modal: 'add-repo') => void
  getNextStepIndex: (index: number) => number
  onOnboardingChange: (state: OnboardingState) => void
  stepIndex: number
  setStepIndex: Dispatch<SetStateAction<number>>
  themeLookBaseline: GlobalSettings | null
  setTheme: Dispatch<SetStateAction<GlobalSettings['theme']>>
  updateSettings: (updates: Partial<GlobalSettings>) => Promise<void> | void
  skipOptions: { skipIntegrations: boolean; skipWindowsTerminal: boolean }
}

export function useOnboardingFlowActions({
  canNavigate,
  busyLabel,
  setBusyLabel,
  setError,
  currentStep,
  consumeStepDurationMs,
  trackCurrentStepCompleted,
  trackTaskSourcesSnapshot,
  settings,
  persistCurrentStep,
  selectedWorkspaceId: worktreeId,
  closeWith,
  openModal,
  getNextStepIndex,
  onOnboardingChange,
  stepIndex,
  setStepIndex,
  themeLookBaseline,
  setTheme,
  updateSettings,
  skipOptions
}: OnboardingFlowActionsArgs) {
  // Latch synchronously: busyLabel commits too late to stop shortcut autorepeat from skipping a step.
  const nextInFlightRef = useRef(false)
  const complete = useCallback(
    async (
      workspaceExecutionHostId: Parameters<typeof launchOnboardingCompletionAgent>[2],
      path: 'workspace' | 'add_project_modal',
      agent: TuiAgent = 'pi'
    ): Promise<boolean> => {
      const closed = await closeWith('completed', ONBOARDING_FINAL_STEP, path)
      if (closed && !worktreeId && path === 'add_project_modal') {
        openModal('add-repo')
      } else if (closed && worktreeId) {
        await launchOnboardingCompletionAgent(worktreeId, agent, workspaceExecutionHostId)
      }
      return closed
    },
    [closeWith, openModal, worktreeId]
  )

  const next = useCallback(
    async (advancedVia: 'button' | 'keyboard' = 'button') => {
      if (!canNavigate() || nextInFlightRef.current || busyLabel) {
        return
      }
      nextInFlightRef.current = true
      const workspaceExecutionHostId = worktreeId
        ? getExecutionHostIdForWorktree(useAppStore.getState(), worktreeId)
        : undefined
      try {
        const result = await persistCurrentStep()
        if (result.ok && canNavigate()) {
          trackCurrentStepCompleted(advancedVia)
          if (currentStep.id === 'notifications') {
            setBusyLabel(
              worktreeId
                ? translate('components.onboarding.flow.actions.startWithPi', 'Start with Pi')
                : translate(
                    'components.onboarding.flow.actions.openingAddProject',
                    'Opening Add Project...'
                  )
            )
            await complete(
              workspaceExecutionHostId,
              worktreeId ? 'workspace' : 'add_project_modal',
              'pi'
            )
            return
          }
          const nextIndex = getNextStepIndex(stepIndex)
          const skippedThroughStepNumber = STEPS[nextIndex].stepNumber - 1
          if (skippedThroughStepNumber > currentStep.stepNumber) {
            try {
              onOnboardingChange(await persistStep(skippedThroughStepNumber))
            } catch (err) {
              toast.error(
                translate(
                  'auto.components.onboarding.use.onboarding.flow.52acfbef51',
                  'Could not save progress'
                ),
                { description: err instanceof Error ? err.message : String(err) }
              )
            }
          }
          if (canNavigate()) {
            setStepIndex(nextIndex)
          }
        }
      } finally {
        setBusyLabel(null)
        nextInFlightRef.current = false
      }
    },
    [
      busyLabel,
      canNavigate,
      complete,
      currentStep.id,
      currentStep.stepNumber,
      getNextStepIndex,
      worktreeId,
      onOnboardingChange,
      persistCurrentStep,
      stepIndex,
      trackCurrentStepCompleted,
      setBusyLabel,
      setStepIndex
    ]
  )

  const setUpLater = useCallback(async () => {
    if (
      !canNavigate() ||
      nextInFlightRef.current ||
      busyLabel ||
      currentStep.id === 'notifications'
    ) {
      return
    }
    nextInFlightRef.current = true
    const workspaceExecutionHostId = worktreeId
      ? getExecutionHostIdForWorktree(useAppStore.getState(), worktreeId)
      : undefined
    const durationMs = consumeStepDurationMs()
    const stepId = currentStep.id
    setError(null)
    setBusyLabel(translate('components.onboarding.flow.actions.continue', 'Continue'))
    try {
      if (stepId === 'theme') {
        const themeToRestore = themeLookBaseline?.theme ?? settings?.theme
        if (themeToRestore) {
          setTheme(themeToRestore)
          applyDocumentTheme(themeToRestore)
          await updateSettings({
            ...(themeLookBaseline ? captureThemeLookSettings(themeLookBaseline) : {}),
            theme: themeToRestore
          })
        }
      }
      if (!canNavigate() || !(await complete(workspaceExecutionHostId, 'workspace', 'pi'))) {
        return
      }
      if (stepId === 'integrations') {
        trackTaskSourcesSnapshot('skip_to_project_setup', durationMs, 'button')
      }
    } finally {
      setBusyLabel(null)
      nextInFlightRef.current = false
    }
  }, [
    busyLabel,
    canNavigate,
    complete,
    consumeStepDurationMs,
    currentStep.id,
    settings,
    trackTaskSourcesSnapshot,
    updateSettings,
    setBusyLabel,
    setError,
    setTheme,
    themeLookBaseline,
    worktreeId
  ])

  const dismissOnboarding = useCallback(
    async (advancedVia: 'button' | 'keyboard' = 'button'): Promise<boolean> => {
      if (!canNavigate() || busyLabel) {
        return false
      }
      setError(null)
      return closeWith('dismissed', currentStep.stepNumber, undefined, {
        durationMs: consumeStepDurationMs(),
        advancedVia
      })
    },
    [busyLabel, canNavigate, closeWith, consumeStepDurationMs, currentStep.stepNumber, setError]
  )

  const back = useCallback(() => {
    if (canNavigate()) {
      setStepIndex((index) => resolveStepIndex(index - 1, skipOptions, 'backward'))
    }
  }, [canNavigate, setStepIndex, skipOptions])

  const jumpToStep = useCallback(
    (idx: number) => {
      if (canNavigate()) {
        setStepIndex(resolveStepIndex(idx, skipOptions, idx < stepIndex ? 'backward' : 'forward'))
      }
    },
    [canNavigate, setStepIndex, skipOptions, stepIndex]
  )

  return { next, setUpLater, dismissOnboarding, back, jumpToStep }
}
