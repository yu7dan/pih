import type { BotAgent } from '../../shared/bot-types'

export type BotToolsFolder = {
  /** The relay grant's owner: the bot, or the host list's reserved owner. */
  botId: string
  folder: string
  signInFolder: string
  otherBotFolders: readonly string[]
  hostMcpServers?: boolean
  hostRevocationGeneration?: number
}

export type BotToolsCli = BotToolsFolder & {
  agent: BotAgent
  command: string
  prefixArgs: string[]
  env: Record<string, string>
  accountHome: string | null
}

/** A bot's tools on this host: Pi delivers them at launch from its folder's file. */
export type BotToolsHome = BotToolsFolder & { agent: BotAgent }

export const hasBotToolsCli = (_home: BotToolsHome): _home is BotToolsCli => false
