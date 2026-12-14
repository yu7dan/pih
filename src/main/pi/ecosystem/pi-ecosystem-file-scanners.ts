import { readdir, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type {
  PiEcosystemResource,
  PiEcosystemScope
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import {
  fileMeta,
  firstBodyLine,
  parseMarkdownFrontmatter,
  readTextCapped
} from './pi-ecosystem-resource-io'

export async function scanExtensions(
  directory: string,
  scope: PiEcosystemScope
): Promise<PiEcosystemResource[]> {
  const resources: PiEcosystemResource[] = []
  let entries
  try {
    entries = await readdir(directory, { withFileTypes: true })
  } catch {
    return resources
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (
      entry.name.startsWith('.') ||
      entry.name.includes('.test.') ||
      entry.name.includes('.spec.')
    ) {
      continue
    }
    const entryPath = join(directory, entry.name)
    if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase()
      if (!['.ts', '.js', '.mjs', '.cjs'].includes(ext)) {
        continue
      }
      const name = entry.name.slice(0, -ext.length)
      resources.push({
        id: `${scope}:extension:${entry.name}`,
        kind: 'extension',
        name,
        scope,
        path: entryPath,
        relativePath: entry.name,
        format: ext.slice(1),
        ...(await fileMeta(entryPath))
      })
      continue
    }
    if (!entry.isDirectory()) {
      continue
    }
    const indexCandidates = ['index.ts', 'index.js', 'index.mjs', 'index.cjs']
    let indexFile: string | null = null
    for (const candidate of indexCandidates) {
      try {
        if ((await stat(join(entryPath, candidate))).isFile()) {
          indexFile = join(entryPath, candidate)
          break
        }
      } catch {
        // try next candidate
      }
    }
    let packageName: string | undefined
    let packageDescription: string | undefined
    let manifestExtensions = false
    try {
      const pkg = JSON.parse(await readTextCapped(join(entryPath, 'package.json'))) as {
        name?: unknown
        description?: unknown
        pi?: { extensions?: unknown }
      }
      if (typeof pkg.name === 'string' && pkg.name.trim()) {
        packageName = pkg.name.trim()
      }
      if (typeof pkg.description === 'string' && pkg.description.trim()) {
        packageDescription = pkg.description.trim()
      }
      manifestExtensions =
        Array.isArray(pkg.pi?.extensions) || typeof pkg.pi?.extensions === 'string'
    } catch {
      // no package manifest
    }
    if (!indexFile && !manifestExtensions) {
      continue
    }
    resources.push({
      id: `${scope}:extension:${entry.name}`,
      kind: 'extension',
      name: packageName ?? entry.name,
      description: packageDescription,
      scope,
      path: entryPath,
      relativePath: entry.name,
      format: 'directory',
      ...(await fileMeta(indexFile ?? entryPath))
    })
  }
  return resources
}

export async function scanPrompts(
  directory: string,
  scope: PiEcosystemScope
): Promise<PiEcosystemResource[]> {
  const resources: PiEcosystemResource[] = []
  let entries
  try {
    entries = await readdir(directory, { withFileTypes: true })
  } catch {
    return resources
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (
      !entry.isFile() ||
      entry.name.startsWith('.') ||
      !entry.name.toLowerCase().endsWith('.md')
    ) {
      continue
    }
    const entryPath = join(directory, entry.name)
    const text = await readTextCapped(entryPath).catch(() => '')
    const { frontmatter, body } = parseMarkdownFrontmatter(text)
    const fileName = entry.name.replace(/\.md$/i, '')
    resources.push({
      id: `${scope}:prompt:${entry.name}`,
      kind: 'prompt',
      name: fileName,
      description: frontmatter.description ?? firstBodyLine(body),
      scope,
      path: entryPath,
      relativePath: entry.name,
      format: 'markdown',
      ...(await fileMeta(entryPath))
    })
  }
  return resources
}

export async function scanThemes(
  directory: string,
  scope: PiEcosystemScope
): Promise<PiEcosystemResource[]> {
  const resources: PiEcosystemResource[] = []
  let entries
  try {
    entries = await readdir(directory, { withFileTypes: true })
  } catch {
    return resources
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (
      !entry.isFile() ||
      entry.name.startsWith('.') ||
      !entry.name.toLowerCase().endsWith('.json')
    ) {
      continue
    }
    const entryPath = join(directory, entry.name)
    const fileName = entry.name.replace(/\.json$/i, '')
    let name = fileName
    let description: string | undefined
    const warnings: string[] = []
    try {
      const parsed = JSON.parse(await readTextCapped(entryPath)) as {
        name?: unknown
        description?: unknown
      }
      if (typeof parsed?.name === 'string' && parsed.name.trim()) {
        name = parsed.name.trim()
      }
      if (typeof parsed?.description === 'string' && parsed.description.trim()) {
        description = parsed.description.trim()
      }
    } catch {
      warnings.push('Invalid theme JSON')
    }
    resources.push({
      id: `${scope}:theme:${entry.name}`,
      kind: 'theme',
      name,
      description,
      scope,
      path: entryPath,
      relativePath: entry.name,
      format: 'json',
      ...(await fileMeta(entryPath)),
      ...(warnings.length ? { warnings } : {})
    })
  }
  return resources
}
