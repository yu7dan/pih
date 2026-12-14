import type { ProviderRateLimits } from './rate-limit-types'

export function readingNeedsSignIn(reading: ProviderRateLimits): boolean {
  return reading.usageMetadata?.failureKind === 'missing-credentials'
}

export function usageSignedOutAt(reading: ProviderRateLimits): number | undefined {
  if (reading.status === 'ok') {
    return undefined
  }
  return (
    reading.usageMetadata?.signedOutAt ??
    (readingNeedsSignIn(reading) ? reading.updatedAt : undefined)
  )
}
