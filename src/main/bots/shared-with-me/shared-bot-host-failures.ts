import type { SharedHostLink } from '../../../shared/remote-runtime/relay/client/shared-host-relay-link'
import type { SharedBotsCloud } from './shared-bots-cloud'

export class SharedBotHostFailures {
  accepted(_shareId: string, _answer: unknown): void {}

  linked(_shareId: string, _link: SharedHostLink, _hostOnline: boolean): void {}

  listed(_answer: unknown): void {}
}

export function reportingSharedBotsCloud(
  cloud: SharedBotsCloud,
  _failures: SharedBotHostFailures
): SharedBotsCloud {
  return cloud
}
