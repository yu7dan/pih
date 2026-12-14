import type { TuiAgent } from '../../agent-launch/catalog/tui-agent'

// Node CLIs whose shims launch a generic script (cli.js), so only the exact install path is authoritative.
export const EXACT_NODE_ENTRYPOINT_IDENTITIES: readonly {
  pattern: RegExp
  agent: TuiAgent
  processName: string
}[] = [
  {
    pattern:
      /(?:^|\/)node_modules\/@(?:earendil-works|mariozechner)\/pi-coding-agent\/dist\/(?:bundle\/)?cli\.js$/,
    agent: 'pi',
    processName: 'pi'
  }
]
