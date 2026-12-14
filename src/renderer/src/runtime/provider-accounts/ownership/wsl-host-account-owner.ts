import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

export type AccountOwner = {
  target: RuntimeClientTarget
  wslHostDistro?: string | null
}

export function accountOwnerFor(
  target: RuntimeClientTarget,
  wslHostDistro: string | null = null
): AccountOwner {
  return { target, wslHostDistro }
}

export function wslHostDistroForTarget(
  _target: RuntimeClientTarget,
  _environments?: unknown
): string | null {
  return null
}
