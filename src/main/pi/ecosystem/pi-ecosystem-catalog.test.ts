import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { collectPiEcosystemCatalog } from './pi-ecosystem-catalog'
import { resolvePiAgentDir } from './pi-ecosystem-paths'

const roots: string[] = []

function tempRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'pih-pi-ecosystem-'))
  roots.push(root)
  return root
}

function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text, 'utf8')
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe('Pi ecosystem catalog', () => {
  it('resolves PI_CODING_AGENT_DIR before the default ~/.pi/agent home', () => {
    expect(resolvePiAgentDir({ PI_CODING_AGENT_DIR: '/tmp/custom-pi' }, '/home/user')).toEqual({
      dir: '/tmp/custom-pi',
      source: 'PI_CODING_AGENT_DIR'
    })
    expect(resolvePiAgentDir({}, '/home/user')).toEqual({
      dir: join('/home/user', '.pi', 'agent'),
      source: 'default'
    })
  })

  it('discovers user and workspace resources and never exposes credential values', async () => {
    const root = tempRoot()
    const agentDir = join(root, 'agent')
    const workspace = join(root, 'workspace')
    write(
      join(agentDir, 'skills', 'pdf-tools', 'SKILL.md'),
      '---\nname: pdf-tools\ndescription: Extract text from PDFs.\n---\n# PDF\n'
    )
    write(join(agentDir, 'extensions', 'hello.ts'), 'export default {}\n')
    write(join(agentDir, 'extensions', 'pkg', 'index.ts'), 'export default {}\n')
    write(
      join(agentDir, 'prompts', 'review.md'),
      '---\ndescription: Review staged changes\n---\nReview ${1}\n'
    )
    write(join(agentDir, 'themes', 'night.json'), '{"name":"night"}')
    write(
      join(agentDir, 'auth.json'),
      JSON.stringify({
        anthropic: { type: 'api_key', key: 'sk-secret-value' },
        radius: { type: 'oauth', access: 'access-secret', refresh: 'refresh-secret', expires: 123 },
        custom: { type: 'api_key', key: '!echo command-secret' }
      })
    )
    write(
      join(agentDir, 'models.json'),
      JSON.stringify({
        providers: {
          magpie: {
            api: 'openai-completions',
            apiKey: 'models-secret',
            baseUrl: 'http://127.0.0.1:3425/v1',
            models: [{ id: 'auto/model', name: 'Auto', reasoning: true, contextWindow: 100000 }]
          }
        }
      })
    )
    write(
      join(agentDir, 'settings.json'),
      JSON.stringify({
        defaultProvider: 'magpie',
        defaultModel: 'auto/model',
        defaultThinkingLevel: 'high',
        theme: 'night'
      })
    )
    write(
      join(workspace, '.pi', 'skills', 'project-skill', 'SKILL.md'),
      '---\ndescription: Project skill.\n---\n'
    )

    const catalog = await collectPiEcosystemCatalog(workspace, {
      env: { PI_CODING_AGENT_DIR: agentDir, OPENAI_API_KEY: 'env-secret-key' },
      home: root
    })

    expect(catalog.agentDir).toBe(agentDir)
    expect(catalog.agentDirSource).toBe('PI_CODING_AGENT_DIR')
    expect(catalog.projectPiDir).toBe(join(workspace, '.pi'))
    expect(catalog.skills.find((group) => group.scope === 'user')?.resources).toMatchObject([
      {
        name: 'pdf-tools',
        description: 'Extract text from PDFs.',
        path: join(agentDir, 'skills', 'pdf-tools')
      }
    ])
    expect(catalog.skills.find((group) => group.scope === 'project')?.resources).toMatchObject([
      { name: 'project-skill', description: 'Project skill.' }
    ])
    expect(catalog.extensions[0]?.resources.map((entry) => entry.name)).toEqual(['hello', 'pkg'])
    expect(catalog.prompts[0]?.resources[0]).toMatchObject({
      name: 'review',
      description: 'Review staged changes'
    })
    expect(catalog.themes[0]?.resources[0]).toMatchObject({ name: 'night' })
    expect(catalog.auth.providerNames).toEqual(['anthropic', 'custom', 'radius'])
    expect(catalog.settings).toMatchObject({
      valid: true,
      defaultProvider: 'magpie',
      defaultModel: 'auto/model',
      defaultThinkingLevel: 'high',
      theme: 'night'
    })

    const providers = new Map(catalog.providers.map((entry) => [entry.provider, entry]))
    expect(providers.get('anthropic')).toMatchObject({
      configured: true,
      authType: 'api_key',
      source: 'auth.json',
      hasStoredCredential: true
    })
    expect(providers.get('radius')).toMatchObject({
      configured: true,
      authType: 'oauth',
      expiresAt: 123,
      hasRefreshToken: true
    })
    expect(providers.get('custom')).toMatchObject({ configured: true, authType: 'command' })
    expect(providers.get('openai')).toMatchObject({
      configured: true,
      authType: 'environment',
      source: 'environment'
    })
    expect(providers.get('magpie')).toMatchObject({ configured: false, source: 'models.json' })
    expect(catalog.models.providers).toEqual([
      {
        id: 'magpie',
        name: undefined,
        api: 'openai-completions',
        modelCount: 1,
        hasApiKey: true,
        hasCustomEndpoint: true
      }
    ])
    expect(catalog.models.models).toEqual([
      {
        provider: 'magpie',
        id: 'auto/model',
        name: 'Auto',
        reasoning: true,
        contextWindow: 100000
      }
    ])

    const serialized = JSON.stringify(catalog)
    for (const secret of [
      'sk-secret-value',
      'access-secret',
      'refresh-secret',
      'command-secret',
      'models-secret',
      'env-secret-key'
    ]) {
      expect(serialized).not.toContain(secret)
    }
  })

  it('reports invalid config files without throwing or leaking their contents', async () => {
    const root = tempRoot()
    const agentDir = join(root, 'agent')
    write(join(agentDir, 'auth.json'), '{"anthropic": {"key": "broken-secret"')
    write(join(agentDir, 'models.json'), '{"providers": {"x": {"apiKey": "leak-secret"}}')
    write(join(agentDir, 'settings.json'), '[]')

    const catalog = await collectPiEcosystemCatalog(null, {
      env: { PI_CODING_AGENT_DIR: agentDir },
      home: root
    })

    expect(catalog.auth).toMatchObject({ exists: true, valid: false })
    expect(catalog.models).toMatchObject({ exists: true, valid: false })
    expect(catalog.settings).toMatchObject({ exists: true, valid: false })
    expect(catalog.warnings.length).toBeGreaterThanOrEqual(3)
    expect(JSON.stringify(catalog)).not.toContain('leak-secret')
    expect(JSON.stringify(catalog)).not.toContain('broken-secret')
  })
})
