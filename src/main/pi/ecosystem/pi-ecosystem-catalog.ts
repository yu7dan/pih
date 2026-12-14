import { join } from 'node:path'
import type {
  PiEcosystemCatalog,
  PiProviderAuthStatus
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { resolvePiEcosystemRoots } from './pi-ecosystem-paths'
import { scanPiEcosystemResources } from './pi-ecosystem-resources'
import { readPiModelsSummary, readPiSettingsSummary } from './pi-ecosystem-config'
import { readPiAuthSummary } from './pi-ecosystem-providers'

export type PiEcosystemCatalogDeps = {
  env?: NodeJS.ProcessEnv
  home?: string
  now?: () => Date
}

export async function collectPiEcosystemCatalog(
  workspacePath: string | null | undefined,
  deps: PiEcosystemCatalogDeps = {}
): Promise<PiEcosystemCatalog> {
  const env = deps.env ?? process.env
  const roots = resolvePiEcosystemRoots(workspacePath, env, deps.home)
  const warnings: string[] = []

  const [skills, extensions, prompts, themes, auth, models, settings] = await Promise.all([
    scanPiEcosystemResources(roots, 'skill'),
    scanPiEcosystemResources(roots, 'extension'),
    scanPiEcosystemResources(roots, 'prompt'),
    scanPiEcosystemResources(roots, 'theme'),
    readPiAuthSummary(roots.agentDir, env),
    readPiModelsSummary(roots.agentDir),
    readPiSettingsSummary(join(roots.agentDir, 'settings.json'))
  ])
  warnings.push(...auth.warnings, ...models.warnings, ...settings.warnings)

  let projectSettings: PiEcosystemCatalog['projectSettings'] = null
  if (roots.projectPiDir) {
    const parsed = await readPiSettingsSummary(join(roots.projectPiDir, 'settings.json'))
    projectSettings = parsed.summary
    warnings.push(...parsed.warnings)
  }
  for (const group of [...skills, ...extensions, ...prompts, ...themes]) {
    if (group.error) {
      warnings.push(`${group.scope} ${group.kind}s: ${group.error}`)
    }
  }

  const providers = mergeProviders(auth.providers, models.providerNames)
  return {
    collectedAt: (deps.now?.() ?? new Date()).toISOString(),
    agentDir: roots.agentDir,
    agentDirSource: roots.agentDirSource,
    projectRoot: roots.projectRoot,
    projectPiDir: roots.projectPiDir,
    skills,
    extensions,
    prompts,
    themes,
    auth: auth.summary,
    providers,
    models: models.summary,
    settings: settings.summary,
    projectSettings,
    warnings
  }
}

function mergeProviders(
  authProviders: readonly PiProviderAuthStatus[],
  modelProviderNames: readonly string[]
): PiProviderAuthStatus[] {
  const byProvider = new Map<string, PiProviderAuthStatus>()
  for (const entry of authProviders) {
    byProvider.set(entry.provider, entry)
  }
  for (const provider of modelProviderNames) {
    if (!byProvider.has(provider)) {
      byProvider.set(provider, {
        provider,
        configured: false,
        authType: 'unknown',
        source: 'models.json',
        hasStoredCredential: false
      })
    }
  }
  return [...byProvider.values()].sort((a, b) => a.provider.localeCompare(b.provider))
}
