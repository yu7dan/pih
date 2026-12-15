import { defineFixture } from '../../../component-fixtures/component-fixture'
import { i18n } from '../../../i18n/i18n'
import type { PiEcosystemCatalog } from '../../../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import { PiEcosystemPane } from './PiEcosystemPane'

const CATALOG: PiEcosystemCatalog = {
  collectedAt: '2026-01-01T12:00:00.000Z',
  agentDir: '/Users/demo/.pi/agent',
  agentDirSource: 'default',
  projectRoot: '/Users/demo/workspace',
  projectPiDir: '/Users/demo/workspace/.pi',
  skills: [
    {
      kind: 'skill',
      scope: 'user',
      directory: '/Users/demo/.pi/agent/skills',
      exists: true,
      resources: [
        {
          id: 'user:skill:pdf-tools',
          kind: 'skill',
          name: 'pdf-tools',
          description: 'Extract text and tables from PDF files.',
          scope: 'user',
          path: '/Users/demo/.pi/agent/skills/pdf-tools',
          relativePath: 'pdf-tools',
          format: 'directory'
        }
      ]
    },
    {
      kind: 'skill',
      scope: 'project',
      directory: '/Users/demo/workspace/.pi/skills',
      exists: false,
      resources: []
    }
  ],
  extensions: [
    {
      kind: 'extension',
      scope: 'user',
      directory: '/Users/demo/.pi/agent/extensions',
      exists: true,
      resources: [
        {
          id: 'user:extension:hello.ts',
          kind: 'extension',
          name: 'hello',
          scope: 'user',
          path: '/Users/demo/.pi/agent/extensions/hello.ts',
          relativePath: 'hello.ts',
          format: 'ts'
        }
      ]
    }
  ],
  prompts: [
    {
      kind: 'prompt',
      scope: 'user',
      directory: '/Users/demo/.pi/agent/prompts',
      exists: true,
      resources: [
        {
          id: 'user:prompt:review.md',
          kind: 'prompt',
          name: 'review',
          description: 'Review staged git changes',
          scope: 'user',
          path: '/Users/demo/.pi/agent/prompts/review.md',
          relativePath: 'review.md',
          format: 'markdown'
        }
      ]
    }
  ],
  themes: [
    {
      kind: 'theme',
      scope: 'user',
      directory: '/Users/demo/.pi/agent/themes',
      exists: false,
      resources: []
    }
  ],
  auth: {
    path: '/Users/demo/.pi/agent/auth.json',
    exists: true,
    valid: true,
    providerNames: ['anthropic', 'radius']
  },
  providers: [
    {
      provider: 'anthropic',
      configured: true,
      authType: 'api_key',
      source: 'auth.json',
      hasStoredCredential: true
    },
    {
      provider: 'openai',
      configured: true,
      authType: 'environment',
      source: 'environment',
      hasStoredCredential: false
    },
    {
      provider: 'magpie',
      configured: false,
      authType: 'unknown',
      source: 'models.json',
      hasStoredCredential: false
    }
  ],
  models: {
    path: '/Users/demo/.pi/agent/models.json',
    exists: true,
    valid: true,
    providers: [
      {
        id: 'magpie',
        api: 'openai-completions',
        modelCount: 1,
        hasApiKey: true,
        hasCustomEndpoint: true
      }
    ],
    models: [
      {
        provider: 'magpie',
        id: 'auto/model',
        name: 'Auto',
        reasoning: true,
        contextWindow: 100000
      }
    ],
    truncated: false
  },
  settings: {
    path: '/Users/demo/.pi/agent/settings.json',
    exists: true,
    valid: true,
    keyCount: 4,
    defaultProvider: 'magpie',
    defaultModel: 'auto/model',
    defaultThinkingLevel: 'high',
    theme: 'dark'
  },
  projectSettings: null,
  warnings: []
}

function stubPiEcosystem(): void {
  Object.assign(window.api, {
    piEcosystem: {
      discover: async () => CATALOG,
      openFolder: async () => ({ path: '/Users/demo/.pi/agent', opened: true })
    }
  })
}

export const populated = defineFixture({
  width: 760,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  setup: stubPiEcosystem,
  render: () => (
    <div className="settings-view-shell bg-background p-6 text-foreground">
      <PiEcosystemPane />
    </div>
  )
})

export const obsidianDark = defineFixture({
  width: 760,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  setup: stubPiEcosystem,
  render: () => (
    <div
      data-pih-theme-scope
      data-pih-theme="obsidian-dark"
      className="dark bg-background p-6 text-foreground"
    >
      <div className="settings-view-shell">
        <PiEcosystemPane />
      </div>
    </div>
  )
})

export const daylightCrystal = defineFixture({
  width: 760,
  interact: async () => {
    await i18n.changeLanguage('en')
  },
  setup: stubPiEcosystem,
  render: () => (
    <div
      data-pih-theme-scope
      data-pih-theme="daylight-crystal"
      className="light bg-background p-6 text-foreground"
    >
      <div className="settings-view-shell">
        <PiEcosystemPane />
      </div>
    </div>
  )
})
