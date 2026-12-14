/** Pih runs Pi only, so no agent session resumes a managed data-account store. */
export function managedDataAccountResumeEnv(_session: {
  agent: string
  filePath?: string
}): Record<string, string> {
  return {}
}
