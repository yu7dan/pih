import type { SetupScriptPromptState } from './setup-script-prompt-render-state'

export function trackSetupScriptPromptExposure(_input: {
  repoId: string
  repoHostIdentity: string
  promptState: SetupScriptPromptState | null
  trackedPromptKeys: Set<string>
}): void {}
