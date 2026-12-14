import os from 'node:os'
import { app } from 'electron'
import type { CrashReportDiagnosticBundle } from '../../../shared/crash-reporting/crash-reporting-diagnostic-bundle'
import {
  type CrashReportSubmitArgs,
  type CrashReportSubmitResult,
  formatUncapturedCrashReportText
} from '../../../shared/crash-reporting/crash-reporting'
import type { CrashReportStore } from '../../crash-reporting/reports/crash-report-store'
import { getRequestedCrashReport } from './crash-reporting-sendable-reports'

export function buildUncapturedCrashReportText(
  notes: string | undefined,
  diagnosticBundle?: CrashReportDiagnosticBundle
): string {
  return formatUncapturedCrashReportText(
    {
      createdAt: new Date().toISOString(),
      appVersion: app.getVersion(),
      platform: os.platform(),
      osRelease: os.release(),
      arch: os.arch(),
      electronVersion: process.versions.electron ?? 'unknown',
      chromeVersion: process.versions.chrome ?? 'unknown'
    },
    notes,
    diagnosticBundle
  )
}

export async function submitCrashReport(
  store: CrashReportStore,
  args: CrashReportSubmitArgs
): Promise<CrashReportSubmitResult> {
  const report = await getRequestedCrashReport(store, args)
  return {
    ok: false,
    status: null,
    error: 'Cloud crash report upload is disabled in Pih.',
    report: report ?? null
  }
}
