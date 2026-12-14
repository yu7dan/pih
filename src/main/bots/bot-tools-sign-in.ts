import type { RpcCallerIdentity } from '../runtime/rpc/callers/rpc-caller-identity'
import { BotFailureError } from '../../shared/bots/bot-failure-copy'
import { readBotToolServers } from './bot-tools-file'
import type { BotToolsHome } from './bot-tools-host'

export type BotToolSignInStatus = 'pending' | 'done' | 'failed' | 'none'

export function botToolSignInStatus(_botId: string, _name: string): BotToolSignInStatus {
  return 'none'
}

export function forgetBotToolSignIns(_botId: string, _name?: string): void {}

export async function connectBotTool(
  _botId: string,
  name: string,
  resolveCli: () => Promise<BotToolsHome>,
  _caller?: RpcCallerIdentity
): Promise<{ authorizationUrl: string | null }> {
  const cli = await resolveCli()
  const servers = await readBotToolServers(cli.folder)
  const server = servers.find((entry) => entry.name === name)
  if (!server) {
    throw new BotFailureError('toolNotFound', { name })
  }
  if ('url' in server && server.credential) {
    throw new BotFailureError('toolNeedsNoSignIn', { name })
  }
  throw new BotFailureError('toolSignInAgentUnsupported', { name })
}

export async function finishBotToolSignIn(
  _cli: Pick<BotToolsHome, 'botId'>,
  _name: string,
  address: string
): Promise<void> {
  try {
    new URL(address.trim())
  } catch {
    throw new BotFailureError('toolSignInAddressIncomplete')
  }
  throw new BotFailureError('toolSignInAddressWrong')
}
