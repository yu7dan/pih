import type { GetSelectedCodexHomePath } from '../../ipc/pty/host-env/types'

export const prepareCodexRuntimeHomeForLaunch: GetSelectedCodexHomePath = async () => null

export const codexStructuredLaunchHomeResolvers = {
  prepareCodexStructuredLaunch: async (_args: { launchEnv: NodeJS.ProcessEnv }) => null,
  resolveCodexStructuredLaunchHome: (_args: { launchEnv: NodeJS.ProcessEnv }) => null
}
