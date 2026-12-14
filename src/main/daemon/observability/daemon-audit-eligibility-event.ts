import type { DaemonAuditObservation } from './daemon-audit-classifier'

export function trackDaemonAuditEligibility(_observation: DaemonAuditObservation): void {}

export function createDaemonAuditEligibilityTracker(
  _monotonicNowMs: () => number = () => performance.now()
): (observation: DaemonAuditObservation) => void {
  return () => {}
}
