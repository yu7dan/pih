import type { BotMcpApp } from './bot-mcp-apps'

type Translate = (key: string, fallback: string, values?: Record<string, unknown>) => string

export function botMcpAppLine(app: Pick<BotMcpApp, 'id' | 'line'>, t: Translate): string {
  return t(`bots.apps.line.${app.id}`, app.line)
}
