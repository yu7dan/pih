// `bots.connect.*`: "Connect Linear" / "Connect GitHub" in one trip, run on this host as its own Orca
// account. The client opens the page this answers (for a server, in the server's own browser session,
// so the return reaches this host's loopback), then waits here for the trip's end.
import {
  ConnectorConnectCancel,
  ConnectorConnectRedeemParams,
  ConnectorConnectStart,
  ConnectorConnectWait
} from '../../../../shared/rpc-contract/bots-connector-setup-params'
import { CONNECTOR_CONNECT_CODE_PATTERN } from '../../../../shared/connectors/contracts/connect-messages'
import type { ConnectorConnectSource } from '../../../../shared/connectors/connector-cloud-contract'
import { BOT_SLACK_DESKTOP_ERRORS } from '../../../../shared/connector-bot-slack-contract'
import { defineMethod, InvalidArgumentError } from '../core'
import { requireTeamSharing } from './bots-caller-gates'

function assertConnectSourceAllowed(source: ConnectorConnectSource): void {
  if (source === 'slack') {
    requireTeamSharing()
  }
}

export const BOT_CONNECT_METHODS = [
  defineMethod({
    name: 'bots.connect.start',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: ConnectorConnectStart,
    handler: async ({ source }, context) => {
      assertConnectSourceAllowed(source)
      context.runtime.bots.assertEnabled()
      return { ok: false as const, error: BOT_SLACK_DESKTOP_ERRORS.signedOut }
    }
  }),
  defineMethod({
    name: 'bots.connect.wait',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: ConnectorConnectWait,
    handler: async () => ({ ok: false as const, error: BOT_SLACK_DESKTOP_ERRORS.signedOut })
  }),
  defineMethod({
    name: 'bots.connect.cancel',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: ConnectorConnectCancel,
    handler: async ({ source }) => {
      assertConnectSourceAllowed(source)
      return { cancelled: true }
    }
  }),
  defineMethod({
    name: 'bots.connect.redeem',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: ConnectorConnectRedeemParams,
    handler: async ({ source, result }, context) => {
      assertConnectSourceAllowed(source)
      if (!CONNECTOR_CONNECT_CODE_PATTERN.test(result)) {
        throw new InvalidArgumentError('That is not an Orca connect link.')
      }
      context.runtime.bots.assertEnabled()
      return { ok: false as const, error: BOT_SLACK_DESKTOP_ERRORS.signedOut }
    }
  })
]
