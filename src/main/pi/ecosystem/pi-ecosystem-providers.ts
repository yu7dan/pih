import { join } from 'node:path'
import type {
  PiAuthSummary,
  PiProviderAuthStatus,
  PiProviderAuthType
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { isRecord, readJsonFile, safeString, sanitizeProviderId } from './pi-ecosystem-json'

/** Primary environment variables Pi documents for each provider. */
const PROVIDER_ENV_KEYS: readonly (readonly [string, readonly string[]])[] = [
  ['anthropic', ['ANTHROPIC_API_KEY', 'ANTHROPIC_OAUTH_TOKEN', 'ANTHROPIC_AUTH_TOKEN']],
  ['ant-ling', ['ANT_LING_API_KEY']],
  ['openai', ['OPENAI_API_KEY']],
  ['deepseek', ['DEEPSEEK_API_KEY']],
  ['nvidia', ['NVIDIA_API_KEY']],
  ['google', ['GEMINI_API_KEY']],
  ['github-copilot', ['COPILOT_GITHUB_TOKEN']],
  ['mistral', ['MISTRAL_API_KEY']],
  ['groq', ['GROQ_API_KEY']],
  ['cerebras', ['CEREBRAS_API_KEY']],
  ['xai', ['XAI_API_KEY']],
  ['openrouter', ['OPENROUTER_API_KEY']],
  ['vercel-ai-gateway', ['AI_GATEWAY_API_KEY']],
  ['zai', ['ZAI_API_KEY']],
  ['zai-coding-cn', ['ZAI_CODING_CN_API_KEY']],
  ['opencode', ['OPENCODE_API_KEY']],
  ['radius', ['RADIUS_API_KEY']],
  ['typesafe', ['TYPESAFE_API_KEY']],
  ['huggingface', ['HF_TOKEN']],
  ['fireworks', ['FIREWORKS_API_KEY']],
  ['together', ['TOGETHER_API_KEY']],
  ['baseten', ['BASETEN_API_KEY']],
  ['kimi', ['KIMI_API_KEY']],
  ['meta', ['META_API_KEY']],
  ['minimax', ['MINIMAX_API_KEY', 'MINIMAX_CN_API_KEY']],
  ['moonshot', ['MOONSHOT_API_KEY']],
  ['qwen-token-plan', ['QWEN_TOKEN_PLAN_TEAM_API_KEY', 'QWEN_TOKEN_PLAN_INDIVIDUAL_API_KEY']],
  ['xiaomi', ['XIAOMI_API_KEY']]
]

type AuthEntryInfo = {
  authType: PiProviderAuthType
  expiresAt?: number
  hasRefreshToken?: boolean
}

function classifyAuthEntry(value: unknown): AuthEntryInfo {
  if (!isRecord(value)) {
    return { authType: 'unknown' }
  }
  const declaredType = safeString(value.type)?.toLowerCase()
  const expiresAt =
    typeof value.expires === 'number' && Number.isFinite(value.expires) ? value.expires : undefined
  const hasRefreshToken =
    typeof value.refresh === 'string' && value.refresh.length > 0 ? true : undefined
  if (declaredType === 'oauth' || (!declaredType && ('access' in value || 'refresh' in value))) {
    return {
      authType: 'oauth',
      ...(expiresAt !== undefined ? { expiresAt } : {}),
      ...(hasRefreshToken ? { hasRefreshToken } : {})
    }
  }
  if (declaredType === 'api_key') {
    const key = safeString(value.key)
    return { authType: key?.startsWith('!') ? 'command' : 'api_key' }
  }
  if (typeof value.key === 'string' || isRecord(value.env)) {
    return { authType: safeString(value.key)?.startsWith('!') ? 'command' : 'api_key' }
  }
  return { authType: 'unknown' }
}

export function parsePiAuthInput(raw: unknown): {
  summary: PiAuthSummary
  providers: PiProviderAuthStatus[]
} {
  if (!isRecord(raw)) {
    return {
      summary: {
        path: '',
        exists: true,
        valid: false,
        error: 'auth.json must contain a JSON object',
        providerNames: []
      },
      providers: []
    }
  }
  const providerNames = Object.keys(raw)
    .map(sanitizeProviderId)
    .filter((name) => name.length > 0)
    .sort()
  const providers: PiProviderAuthStatus[] = providerNames.map((provider) => {
    const info = classifyAuthEntry(raw[provider])
    return {
      provider,
      configured: true,
      authType: info.authType,
      source: 'auth.json',
      hasStoredCredential: true,
      ...(info.expiresAt !== undefined ? { expiresAt: info.expiresAt } : {}),
      ...(info.hasRefreshToken ? { hasRefreshToken: true } : {})
    }
  })
  return { summary: { path: '', exists: true, valid: true, providerNames }, providers }
}

export async function readPiAuthSummary(
  agentDir: string,
  env: NodeJS.ProcessEnv = process.env
): Promise<{
  summary: PiAuthSummary
  providers: PiProviderAuthStatus[]
  warnings: string[]
}> {
  const path = join(agentDir, 'auth.json')
  const result = await readJsonFile(path)
  const warnings: string[] = []
  let summary: PiAuthSummary
  let providers: PiProviderAuthStatus[] = []
  if (result.exists === false) {
    summary = { path, exists: false, valid: true, providerNames: [] }
  } else if (result.valid === false) {
    summary = { path, exists: true, valid: false, error: result.error, providerNames: [] }
    warnings.push(`auth.json: ${result.error}`)
  } else if (!isRecord(result.value)) {
    summary = {
      path,
      exists: true,
      valid: false,
      error: 'auth.json must contain a JSON object',
      providerNames: []
    }
    warnings.push('auth.json: expected a JSON object')
  } else {
    const parsed = parsePiAuthInput(result.value)
    summary = { ...parsed.summary, path }
    providers = parsed.providers
  }

  for (const [provider, envKeys] of PROVIDER_ENV_KEYS) {
    if (providers.some((entry) => entry.provider === provider)) {
      continue
    }
    if (envKeys.some((key) => Boolean(env[key]?.trim()))) {
      providers.push({
        provider,
        configured: true,
        authType: 'environment',
        source: 'environment',
        hasStoredCredential: false
      })
    }
  }
  return { summary, providers, warnings }
}
