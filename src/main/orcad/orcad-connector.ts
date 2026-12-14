import type { Store } from '../persistence/loading-store/store'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import type { BackendServiceCleanup } from '../backend/service-composition'

/** Hosted Connector Cloud is disabled in Pih; preserve the cleanup hook for local bot icon records. */
export function installOrcadConnector(
  runtime: OrcaRuntimeService,
  _store: Store,
  registerCleanup: (cleanup: BackendServiceCleanup) => void
): { connect: () => void } {
  return {
    connect: () => {
      registerCleanup(async () => {
        await runtime.bots.slackIcons.shownRecords.finalSave()
      })
    }
  }
}
