export type PiEcosystemScope = 'user' | 'project'
export type PiEcosystemResourceKind = 'skill' | 'extension' | 'prompt' | 'theme'

export type PiEcosystemResource = {
  id: string
  kind: PiEcosystemResourceKind
  name: string
  description?: string
  scope: PiEcosystemScope
  path: string
  relativePath: string
  format?: string
  sizeBytes?: number
  modifiedAt?: string
  warnings?: string[]
}

export type PiEcosystemResourceGroup = {
  kind: PiEcosystemResourceKind
  scope: PiEcosystemScope
  directory: string
  exists: boolean
  resources: PiEcosystemResource[]
  error?: string
}

export type PiEcosystemSettingsSummary = {
  path: string
  exists: boolean
  valid: boolean
  error?: string
  keyCount?: number
  defaultProvider?: string
  defaultModel?: string
  defaultThinkingLevel?: string
  theme?: string
}

export type PiEcosystemModelEntry = {
  provider: string
  id: string
  name?: string
  reasoning: boolean
  contextWindow?: number
}

export type PiEcosystemModelProviderSummary = {
  id: string
  name?: string
  api?: string
  modelCount: number
  hasApiKey: boolean
  hasCustomEndpoint: boolean
}

export type PiEcosystemModelsSummary = {
  path: string
  exists: boolean
  valid: boolean
  error?: string
  providers: PiEcosystemModelProviderSummary[]
  models: PiEcosystemModelEntry[]
  truncated: boolean
}

export type PiProviderAuthType = 'oauth' | 'api_key' | 'environment' | 'command' | 'unknown'

export type PiProviderAuthStatus = {
  provider: string
  configured: boolean
  authType: PiProviderAuthType
  source: 'auth.json' | 'environment' | 'models.json'
  hasStoredCredential: boolean
  expiresAt?: number
  hasRefreshToken?: boolean
}

export type PiAuthSummary = {
  path: string
  exists: boolean
  valid: boolean
  error?: string
  /** Provider names only; credential values never leave main. */
  providerNames: string[]
}

export type PiEcosystemCatalog = {
  collectedAt: string
  agentDir: string
  agentDirSource: 'PI_CODING_AGENT_DIR' | 'default'
  projectRoot: string | null
  projectPiDir: string | null
  skills: PiEcosystemResourceGroup[]
  extensions: PiEcosystemResourceGroup[]
  prompts: PiEcosystemResourceGroup[]
  themes: PiEcosystemResourceGroup[]
  auth: PiAuthSummary
  providers: PiProviderAuthStatus[]
  models: PiEcosystemModelsSummary
  settings: PiEcosystemSettingsSummary
  projectSettings: PiEcosystemSettingsSummary | null
  warnings: string[]
}

export type PiEcosystemDiscoverParams = {
  workspacePath?: string | null
}

export type PiEcosystemOpenFolderParams = {
  scope: PiEcosystemScope
  kind: 'root' | PiEcosystemResourceKind
  workspacePath?: string | null
}

export type PiEcosystemOpenFolderResult = {
  path: string
  opened: boolean
  error?: string
}
