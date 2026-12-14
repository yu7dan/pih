import { PI_RPC_RUNTIME_REGISTRATION } from '../../pi/rpc-runtime-registration'

export async function smokeLoadOrcadStructuredProviders(): Promise<void> {
  if (!PI_RPC_RUNTIME_REGISTRATION) {
    throw new Error('Pi RPC runtime registration failed to load')
  }
}
