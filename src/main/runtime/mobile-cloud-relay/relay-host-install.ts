import type { OrcaRuntimeRpcServer } from '../rpc/server/runtime-rpc'
import type { MobileRelayStatusPublisher } from '../../../shared/remote-runtime/relay/mobile-relay-status'

export type RelayHostOptions = {
  runtimeRpc: OrcaRuntimeRpcServer
  userDataPath: string
  appVersion: string
  whenNetworkReady: Promise<unknown>
  isFenced: () => boolean
  onStatus: MobileRelayStatusPublisher
}

export type RelayHost = {
  accountChanged: () => void
  signOutStarted: () => void
  fence: () => void
  ensureLive: () => void
  stop: () => void
}

/** Hosted Orca Cloud relay is disabled in Pih; LAN/direct mobile pairing stays intact. */
export function installRelayHost(options: RelayHostOptions): RelayHost {
  return {
    accountChanged: () => {},
    signOutStarted: () => {},
    fence: () => {},
    ensureLive: () => {},
    stop: () => {
      options.runtimeRpc.setMobileRelayPairingProviderInstaller(null)
      options.runtimeRpc.setMobileRelayPairingProvider(null)
    }
  }
}
