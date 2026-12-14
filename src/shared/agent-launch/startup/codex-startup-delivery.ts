export type StartupCommandDelivery = 'fast' | 'shell-ready'

export function hasCodexNativeDraftFlag(_command: string | null | undefined): boolean {
  return false
}

export function isCodexStartupCommand(_command: string | null | undefined): boolean {
  return false
}

export function shouldUseShellReadyStartupDelivery(args: {
  command: string | null | undefined
  startupCommandDelivery?: StartupCommandDelivery
  shellPath?: string
}): boolean {
  return args.startupCommandDelivery === 'shell-ready'
}
