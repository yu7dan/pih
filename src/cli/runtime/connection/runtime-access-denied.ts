import { RuntimeClientError } from './types'

export function runtimeAccessDeniedError(
  error: Error,
  metadataPath?: string
): RuntimeClientError | null {
  const systemCode = 'code' in error ? error.code : undefined
  if (systemCode !== 'EPERM' && systemCode !== 'EACCES') {
    return null
  }
  const [blocked, target] = metadataPath
    ? [`reading Pih runtime metadata at ${metadataPath}`, 'read']
    : ['connecting to Pih', 'connection']
  const message = `Permission denied ${blocked} (${systemCode}). Pih may be running normally; this command's sandbox or OS permissions block the ${target}.`
  const retryStep =
    'Re-run this command outside its sandbox, or as a user allowed to reach the Pih runtime.'
  return new RuntimeClientError('runtime_access_denied', message, {
    systemCode,
    nextSteps: [
      retryStep,
      "Do not restart Pih or run 'pih open'; a restart cannot grant this command access."
    ]
  })
}
