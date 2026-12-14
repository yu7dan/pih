export type PluginSources = {
  /** Source body of Pi's `orca-agent-status.ts` to drop into <overlay>/extensions/. */
  piExtensionSource?: string
}
/** Result of installing Pi-compatible status into a real agent home. */
export type MaterializePiResult = {
  /** Real agent dir when extensions were installed there. */
  sourceAgentDir?: string
  /** Absolute path to orca-agent-status.ts. */
  statusExtensionPath?: string
}
