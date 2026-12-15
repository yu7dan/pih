export type StepNumber = 1 | 2 | 3 | 4 | 5
export type StepId =
  | 'welcome'
  | 'agent_surface'
  | 'agent'
  | 'theme'
  | 'integrations'
  | 'windows_terminal'
  | 'notifications'

export type AgentSurface = 'chat' | 'terminal'

/** Pi-first onboarding: tagline → theme → notifications. Engine/integration/terminal setup lives in Settings. */
export const STEPS: readonly {
  id: StepId
  stepNumber: StepNumber
  valueKind: 'welcome' | 'agent' | 'theme' | 'integrations' | 'windows_terminal' | 'notifications'
}[] = [
  { id: 'welcome', stepNumber: 1, valueKind: 'welcome' },
  { id: 'theme', stepNumber: 2, valueKind: 'theme' },
  { id: 'notifications', stepNumber: 5, valueKind: 'notifications' }
]

/** Resume at the first page past the last completed step number; finished flows reopen on the last page. */
export function stepIndexAfterCompletedStep(lastCompletedStep: number): number {
  const index = STEPS.findIndex((step) => step.stepNumber > lastCompletedStep)
  return index === -1 ? STEPS.length - 1 : index
}
