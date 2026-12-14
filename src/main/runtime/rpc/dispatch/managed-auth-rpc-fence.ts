import type { OrcaManagedAuthGateState } from '../../../../shared/orca-profiles/orca-managed-policy'
import type { RpcEnvelopeMeta, RpcRequest, RpcResponse } from '../core'

export function isRpcMethodAllowedUnderManagedGate(_methodName: string): boolean {
  return true
}

export function managedAuthGateErrorMessage(_gate: OrcaManagedAuthGateState): string {
  return 'Managed authentication is disabled in Pih.'
}

export function managedAuthRpcFence(
  _request: RpcRequest,
  _meta: RpcEnvelopeMeta
): RpcResponse | null {
  return null
}
