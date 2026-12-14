const WINDOWS_CMD_SHIMS = new Set(['npx', 'npm', 'pnpm', 'pnpx', 'yarn'])
const CMD_SPECIAL = /[&|<>^()%]/g

export function cmdShimArgument(arg: string): string {
  return arg === '' || /[\s"]/.test(arg) ? arg : arg.replace(CMD_SPECIAL, '^^^$&')
}

export function cmdShimmedCommand(
  server: { command: string; args: readonly string[] },
  platform: NodeJS.Platform = process.platform
): { command: string; args: string[] } {
  const shim = platform === 'win32' && WINDOWS_CMD_SHIMS.has(server.command.toLowerCase())
  return shim
    ? { command: 'cmd', args: ['/c', server.command, ...server.args.map(cmdShimArgument)] }
    : { command: server.command, args: [...server.args] }
}
