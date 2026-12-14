import type { LinearConnectResult } from '@/runtime/linear/runtime-linear-client'
import {
  linearConnectForTarget,
  linearDisconnectForTarget,
  linearStatusOfHost,
  linearTestConnectionForTarget
} from '@/runtime/linear/runtime-linear-account-client'
import {
  looksLikeAuthError,
  withoutLinearAccountWorkspaces
} from '@/store/slices/linear/linear-cache'
import type { LinearConnectionStatus } from '../../../../../shared/linear/workspace-types'
import type { SettingsHostScope } from '../../settings/host-scope/settings-host-scope'
import { useTranslate } from '@/i18n/use-translate'
import { getIntegrationHostScope } from '../../provider-accounts/provider-account-scope'
import type { LinearApiKeyDialogHost } from './linear-api-key-dialog'
import {
  linearStatusWithAccess,
  type IntegrationCardConnection
} from './integration-card-connection'
import {
  useHostIntegrationConnection,
  type HostIntegrationAdapter,
  type HostIntegrationConnection
} from './use-host-integration-connection'

export type HostLinearConnection = HostIntegrationConnection<
  LinearConnectionStatus,
  string,
  LinearConnectResult,
  string,
  string
>

const LINEAR_ADAPTER: HostIntegrationAdapter<
  LinearConnectionStatus,
  string,
  LinearConnectResult,
  string,
  string
> = {
  integration: 'linear',
  notConnected: { connected: false, viewer: null },
  readStatus: linearStatusOfHost,
  connect: linearConnectForTarget,
  test: linearTestConnectionForTarget,
  disconnect: linearDisconnectForTarget,
  afterConnect: (result, status) => (result.ok ? linearStatusWithAccess(status, result) : status),
  // A passing test can re-file the key under another workspace; a key the provider refuses is dropped.
  afterTest: (result, workspaceId, status) =>
    result.ok
      ? linearStatusWithAccess(
          result.workspace && result.workspace.id !== workspaceId
            ? withoutLinearAccountWorkspaces(status, [workspaceId])
            : status,
          result
        )
      : looksLikeAuthError(result.error)
        ? withoutLinearAccountWorkspaces(status, [workspaceId])
        : status,
  afterDisconnect: (workspaceId, status) => withoutLinearAccountWorkspaces(status, [workspaceId]),
  failedResult: (error) => ({ ok: false, error }),
  updateHostToChange: (t, host) =>
    t(
      'components.integrations.linear.updateHostToChange',
      'Update Orca on {{host}} to change its Linear access from here.',
      { host }
    ),
  hostUnreachable: (t, host) =>
    t(
      'components.integrations.linear.hostUnreachable',
      "Couldn't read Linear access from {{host}}. Nothing from this computer is shown in its place.",
      { host }
    )
}

/** Linear access on the host the Settings picker names. */
export function useHostLinearConnection(hostScope: SettingsHostScope): HostLinearConnection {
  return useHostIntegrationConnection(hostScope, LINEAR_ADAPTER)
}

function toPickedCardConnection<
  Status extends { connected: boolean },
  ConnectArg,
  ConnectResult extends { ok: boolean; error?: string },
  TestArg,
  DisconnectArg,
  DialogHost
>(
  hostScope: SettingsHostScope,
  host: HostIntegrationConnection<Status, ConnectArg, ConnectResult, TestArg, DisconnectArg>,
  dialogHost: DialogHost,
  scope: ReturnType<typeof getIntegrationHostScope>
): IntegrationCardConnection<Status, TestArg, DisconnectArg, DialogHost> {
  return {
    // A removed host closes its open dialog like a host switch does.
    hostKey: hostScope.available ? host.hostKey : 'unavailable',
    remote: host.remote,
    status: host.status,
    checking: host.checking,
    connected: host.unreachableNote === null && host.status.connected,
    scope,
    followsHostPicker: true,
    unreachableNote: host.unreachableNote,
    writeBlockedNote: host.writeBlockedNote,
    recheck: host.recheck,
    rechecking: host.rechecking,
    test: host.test,
    disconnect: host.disconnect,
    dialogHost
  }
}

export function usePickedHostLinearConnection(
  hostScope: SettingsHostScope
): IntegrationCardConnection<LinearConnectionStatus, string, string, LinearApiKeyDialogHost> {
  const host = useHostLinearConnection(hostScope)
  const t = useTranslate()
  return toPickedCardConnection(
    hostScope,
    host,
    { label: host.hostLabel, remote: host.remote, connect: host.connect },
    getIntegrationHostScope(hostScope.target, host.serverName, t)
  )
}
