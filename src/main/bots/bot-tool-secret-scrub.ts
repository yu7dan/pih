import type { BotToolsCli } from './bot-tools-host'

export async function scrubClaudeToolMirror(_cli: BotToolsCli): Promise<void> {}

export class ClaudeMirrorScrubs {
  async ensure(_cli: BotToolsCli): Promise<void> {}
}
