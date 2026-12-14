// RPC turns require agent_settled (Pi 0.84+); older versions remain terminal-only.
export const PI_RPC_MINIMUM_VERSIONS = ['0.84.0'] as const

export const PI_RPC_BASE_MINIMUM_VERSION = PI_RPC_MINIMUM_VERSIONS[0]
