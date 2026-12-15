import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAppStore } from '@/store/index'
import {
  selectOnboardingWorkspaceId,
  selectOnboardingWorkspaceName
} from './onboarding-workspace-selection'
import { applyDocumentTheme } from '@/app-shell/appearance/document-theme'
import { resolvePaintedTheme } from '@/app-shell/appearance/terminal-app-theme'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type { OnboardingState } from '../../../../shared/onboarding/onboarding-state-types'
import { STEPS, stepIndexAfterCompletedStep } from './use-onboarding-flow-types'
import { useCloseWith, usePersistCurrentStep } from './use-onboarding-flow-persistence'
import { resolveOnboardingSettingsHydration } from './onboarding-settings-hydration'
import { remapOpenOnboardingLastCompletedStep, resolveStepIndex } from './onboarding-flow-state'
import { useOnboardingFlowActions } from './use-onboarding-flow-actions'

const NO_SKIPPED_STEPS = { skipIntegrations: false, skipWindowsTerminal: false }
const canNavigate = (): boolean => true

export function useOnboardingFlow(
  onboarding: OnboardingState,
  onOnboardingChange: (state: OnboardingState) => void
) {
  const settings = useAppStore((s) => s.settings)
  const updateSettingsOrThrow = useAppStore((s) => s.updateSettingsOrThrow)
  const openModal = useAppStore((s) => s.openModal)
  const selectedWorkspaceId = useAppStore(selectOnboardingWorkspaceId)
  const selectedWorkspaceName = useAppStore(selectOnboardingWorkspaceName)

  const remappedLastCompletedStep = remapOpenOnboardingLastCompletedStep(onboarding)
  const initialStep = resolveStepIndex(
    stepIndexAfterCompletedStep(remappedLastCompletedStep),
    NO_SKIPPED_STEPS,
    'forward'
  )
  const [stepIndex, setStepIndex] = useState(initialStep)
  const [theme, setTheme] = useState<GlobalSettings['theme']>(settings?.theme ?? 'dark')
  const [busyLabel, setBusyLabel] = useState<string | null>(null)
  const [, setError] = useState<string | null>(null)

  // Settings arrive after lazy initialization; sync before commit unless the user already edited.
  const themeInteractedRef = useRef(false)
  const [settingsHydrated, setSettingsHydrated] = useState(settings != null)
  const settingsHydration = resolveOnboardingSettingsHydration({
    settings,
    settingsHydrated,
    themeInteracted: themeInteractedRef.current,
    agentInteracted: true,
    currentTheme: theme,
    currentAgent: null
  })
  if (settingsHydration) {
    setSettingsHydrated(settingsHydration.settingsHydrated)
    if (settingsHydration.theme !== undefined) {
      setTheme(settingsHydration.theme)
    }
  }

  const setThemeInteractive = useCallback((value: GlobalSettings['theme']) => {
    themeInteractedRef.current = true
    setTheme(value)
  }, [])

  const currentStep = STEPS[stepIndex]
  const progressSteps = useMemo(() => STEPS.map((step, index) => ({ step, index })), [])
  const progressStepIndex = Math.max(
    0,
    progressSteps.findIndex(({ index }) => index === stepIndex)
  )
  const [initialStartTime] = useState(() => Date.now())
  const startTimeRef = useRef<number>(initialStartTime)

  // Unmount-only restoration needs the latest painted theme without rerunning on settings changes.
  const paintedTheme = resolvePaintedTheme(settings, settings?.theme ?? 'dark')
  const paintedThemeRef = useRef<GlobalSettings['theme']>(paintedTheme)
  useEffect(() => {
    paintedThemeRef.current = paintedTheme
  }, [paintedTheme])
  // Why per entry: "Set up later" keeps the look the user arrived with, and each pick
  // replaces only its own mode's slot from here.
  const [themeLookBaseline, setThemeLookBaseline] = useState<GlobalSettings | null>(null)
  if (currentStep.id !== 'theme' && themeLookBaseline) {
    setThemeLookBaseline(null)
  } else if (currentStep.id === 'theme' && settings && !themeLookBaseline) {
    setThemeLookBaseline(settings)
  }

  const previewTheme = resolvePaintedTheme(settings, theme)
  useEffect(() => {
    applyDocumentTheme(previewTheme)
  }, [previewTheme])

  useEffect(() => {
    return () => {
      applyDocumentTheme(paintedThemeRef.current)
    }
  }, [])

  const getNextStepIndex = useCallback(
    (idx: number): number => resolveStepIndex(idx + 1, NO_SKIPPED_STEPS, 'forward'),
    []
  )
  const consumeStepDurationMs = useCallback(() => 0, [])
  const setLifecycleRootRef = useCallback((_node: HTMLElement | null) => {}, [])
  const trackTaskSourcesSnapshot = useCallback(() => {}, [])
  const trackCurrentStepCompleted = useCallback(() => {}, [])

  const closeWith = useCloseWith({
    onOnboardingChange,
    startTimeRef,
    setError
  })

  const persistCurrentStep = usePersistCurrentStep({
    currentStepId: currentStep.id,
    theme,
    settings,
    updateSettings: updateSettingsOrThrow,
    onboardingChecklist: onboarding.checklist,
    onOnboardingChange,
    setError
  })

  const { next, setUpLater, dismissOnboarding, back, jumpToStep } = useOnboardingFlowActions({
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
    selectedWorkspaceId,
    closeWith,
    openModal,
    getNextStepIndex,
    onOnboardingChange,
    stepIndex,
    setStepIndex,
    themeLookBaseline,
    setTheme,
    updateSettings: updateSettingsOrThrow,
    skipOptions: NO_SKIPPED_STEPS
  })

  return {
    settings,
    waitingForSettings: false,
    busyLabel,
    canNavigate,
    updateSettings: useAppStore((s) => s.updateSettings),
    stepIndex,
    progressSteps,
    progressStepIndex,
    currentStep,
    theme,
    setTheme: setThemeInteractive,
    themeLookBaseline,
    setThemeLookBaseline,
    hasSelectedWorkspace: selectedWorkspaceId !== null,
    workspaceName: selectedWorkspaceName,
    openAddProject: () => openModal('add-repo'),
    next,
    setUpLater,
    dismissOnboarding,
    back,
    jumpToStep,
    setLifecycleRootRef
  }
}
