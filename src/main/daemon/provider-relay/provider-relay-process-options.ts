import {
  providerChildClosePolicy,
  providerChildCloseProven
} from '../../provider-process/provider-child-exit-proof-ladder'

/** Windows accepts a voluntary stdin-end exit without reaping its process tree. */
export function providerRelayProcessOptions(platform: NodeJS.Platform) {
  if (platform === 'win32') {
    return {
      policy: (supervised: boolean) => providerChildClosePolicy(supervised, platform),
      acceptClose: providerChildCloseProven
    }
  }
  return {
    acceptClose: (result: { root: string; tree: string | null }) =>
      result.root === 'exited' && result.tree === 'exited'
  }
}
