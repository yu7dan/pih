import { rm } from 'node:fs/promises'
import { changeBotToolServers } from './bot-tools-file'
import type { BotToolsHome } from './bot-tools-host'

export async function removeBotTool(cli: BotToolsHome, name: string): Promise<void> {
  await changeBotToolServers(cli.folder, (current) =>
    current.filter((server) => server.name !== name)
  )
}

export async function forgetBotTools(cli: BotToolsHome): Promise<void> {
  await rm(cli.signInFolder, { recursive: true, force: true })
}
