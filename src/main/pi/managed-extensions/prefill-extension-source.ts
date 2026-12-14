import type { PiAgentKind } from '../../../shared/agent-launch/catalog/pi-agent-kind'

export const ORCA_PI_PREFILL_EXTENSION_FILE = 'orca-prefill.ts'

const PREFILL_ENV_VAR_BY_KIND: Record<PiAgentKind, string> = {
  pi: 'ORCA_PI_PREFILL'
}

export function getPiPrefillExtensionSource(kind: PiAgentKind): string {
  return ['export default function (pi) {', ...getPiPrefillHandlerSourceLines(kind), '}', ''].join(
    '\n'
  )
}

export function getPiPrefillHandlerSourceLines(
  kind: PiAgentKind,
  _wrapInStatusOwner = false
): string[] {
  const envVar = PREFILL_ENV_VAR_BY_KIND[kind]
  return [
    `  pi.on('session_start', async (event, ctx) => {`,
    '    if (!process.env.ORCA_PANE_KEY || ctx?.hasUI === false) return',
    "    if (event.reason !== 'startup') return",
    `    const prefill = process.env.${envVar}`,
    "    if (!prefill || typeof ctx?.ui?.setEditorText !== 'function') return",
    `    delete process.env.${envVar}`,
    '    try {',
    '      ctx.ui.setEditorText(prefill)',
    '    } catch {}',
    '  })'
  ]
}
