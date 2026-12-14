import { join } from 'node:path'
import type {
  PiEcosystemModelEntry,
  PiEcosystemModelProviderSummary,
  PiEcosystemModelsSummary,
  PiEcosystemSettingsSummary
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { isRecord, readJsonFile, safeString, sanitizeProviderId } from './pi-ecosystem-json'

const MAX_MODELS = 500

export function parsePiModelsInput(raw: unknown): {
  providers: PiEcosystemModelProviderSummary[]
  models: PiEcosystemModelEntry[]
  truncated: boolean
  valid: boolean
  error?: string
} {
  if (!isRecord(raw)) {
    return {
      providers: [],
      models: [],
      truncated: false,
      valid: false,
      error: 'models.json must contain a JSON object'
    }
  }
  const rawProviders = isRecord(raw.providers) ? raw.providers : {}
  const providers: PiEcosystemModelProviderSummary[] = []
  const models: PiEcosystemModelEntry[] = []
  let truncated = false
  for (const providerId of Object.keys(rawProviders).sort()) {
    const provider = rawProviders[providerId]
    if (!isRecord(provider)) {
      continue
    }
    const providerModels = Array.isArray(provider.models) ? provider.models : []
    providers.push({
      id: sanitizeProviderId(providerId),
      name: safeString(provider.name),
      api: safeString(provider.api),
      modelCount: providerModels.length,
      hasApiKey: Boolean(safeString(provider.apiKey)),
      hasCustomEndpoint: Boolean(safeString(provider.baseUrl))
    })
    for (const model of providerModels) {
      if (!isRecord(model)) {
        continue
      }
      const id = safeString(model.id)
      if (!id) {
        continue
      }
      if (models.length >= MAX_MODELS) {
        truncated = true
        continue
      }
      models.push({
        provider: sanitizeProviderId(providerId),
        id: id.slice(0, 200),
        name: safeString(model.name),
        reasoning: model.reasoning === true,
        contextWindow:
          typeof model.contextWindow === 'number' && Number.isFinite(model.contextWindow)
            ? model.contextWindow
            : undefined
      })
    }
  }
  return { providers, models, truncated, valid: true }
}

export async function readPiModelsSummary(agentDir: string): Promise<{
  summary: PiEcosystemModelsSummary
  providerNames: string[]
  warnings: string[]
}> {
  const path = join(agentDir, 'models.json')
  const result = await readJsonFile(path)
  const warnings: string[] = []
  if (result.exists === false) {
    return {
      summary: { path, exists: false, valid: true, providers: [], models: [], truncated: false },
      providerNames: [],
      warnings
    }
  }
  if (result.valid === false) {
    warnings.push(`models.json: ${result.error}`)
    return {
      summary: {
        path,
        exists: true,
        valid: false,
        error: result.error,
        providers: [],
        models: [],
        truncated: false
      },
      providerNames: [],
      warnings
    }
  }
  const parsed = parsePiModelsInput(result.value)
  if (parsed.valid === false) {
    warnings.push(`models.json: ${parsed.error ?? 'invalid'}`)
  }
  return {
    summary: {
      path,
      exists: true,
      valid: parsed.valid,
      ...(parsed.error ? { error: parsed.error } : {}),
      providers: parsed.providers,
      models: parsed.models,
      truncated: parsed.truncated
    },
    providerNames: parsed.providers.map((provider) => provider.id),
    warnings
  }
}

export async function readPiSettingsSummary(path: string): Promise<{
  summary: PiEcosystemSettingsSummary
  warnings: string[]
}> {
  const result = await readJsonFile(path)
  const warnings: string[] = []
  if (result.exists === false) {
    return { summary: { path, exists: false, valid: true }, warnings }
  }
  if (result.valid === false) {
    warnings.push(`settings.json: ${result.error}`)
    return { summary: { path, exists: true, valid: false, error: result.error }, warnings }
  }
  if (!isRecord(result.value)) {
    warnings.push('settings.json: expected a JSON object')
    return {
      summary: {
        path,
        exists: true,
        valid: false,
        error: 'settings.json must contain a JSON object'
      },
      warnings
    }
  }
  return {
    summary: {
      path,
      exists: true,
      valid: true,
      keyCount: Object.keys(result.value).length,
      defaultProvider: safeString(result.value.defaultProvider),
      defaultModel: safeString(result.value.defaultModel),
      defaultThinkingLevel: safeString(result.value.defaultThinkingLevel),
      theme: safeString(result.value.theme)
    },
    warnings
  }
}
