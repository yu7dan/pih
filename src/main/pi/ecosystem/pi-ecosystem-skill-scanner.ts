import { readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type {
  PiEcosystemResource,
  PiEcosystemScope
} from '../../../shared/rpc-contract/pi-ecosystem/pi-ecosystem-types'
import {
  fileMeta,
  firstBodyLine,
  parseMarkdownFrontmatter,
  readTextCapped,
  toRelative
} from './pi-ecosystem-resource-io'

const MAX_ENTRIES = 2_000
const MAX_SKILL_DEPTH = 4

async function scanSkill(
  skillDir: string,
  skillFile: string,
  baseDir: string,
  scope: PiEcosystemScope
): Promise<PiEcosystemResource> {
  const warnings: string[] = []
  let frontmatter: ReturnType<typeof parseMarkdownFrontmatter>['frontmatter'] = {}
  let body = ''
  try {
    const parsed = parseMarkdownFrontmatter(await readTextCapped(skillFile))
    frontmatter = parsed.frontmatter
    body = parsed.body
  } catch {
    warnings.push('Could not read SKILL.md')
  }
  const name = frontmatter.name ?? basename(skillDir)
  if (!frontmatter.description) {
    warnings.push('Missing description in frontmatter')
  }
  const relativePath = toRelative(baseDir, skillDir)
  return {
    id: `${scope}:skill:${relativePath}`,
    kind: 'skill',
    name,
    description: frontmatter.description ?? firstBodyLine(body),
    scope,
    path: skillDir,
    relativePath,
    format: 'directory',
    ...(await fileMeta(skillFile)),
    ...(warnings.length ? { warnings } : {})
  }
}

export async function scanSkills(
  directory: string,
  scope: PiEcosystemScope
): Promise<PiEcosystemResource[]> {
  const resources: PiEcosystemResource[] = []
  let seen = 0

  const walk = async (current: string, depth: number): Promise<void> => {
    if (depth > MAX_SKILL_DEPTH || seen >= MAX_ENTRIES) {
      return
    }
    let entries
    try {
      entries = await readdir(current, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (seen >= MAX_ENTRIES) {
        return
      }
      if (entry.name.startsWith('.') || entry.name === 'node_modules') {
        continue
      }
      const entryPath = join(current, entry.name)
      seen += 1
      if (entry.isDirectory()) {
        const skillFile = join(entryPath, 'SKILL.md')
        let hasSkillFile = false
        try {
          hasSkillFile = (await stat(skillFile)).isFile()
        } catch {
          hasSkillFile = false
        }
        if (hasSkillFile) {
          resources.push(await scanSkill(entryPath, skillFile, directory, scope))
          continue
        }
        await walk(entryPath, depth + 1)
        continue
      }
      if (depth === 0 && entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        const text = await readTextCapped(entryPath).catch(() => '')
        const { frontmatter, body } = parseMarkdownFrontmatter(text)
        const fileName = entry.name.replace(/\.md$/i, '')
        const warnings: string[] = []
        if (!frontmatter.description) {
          warnings.push('Missing description in frontmatter')
        }
        resources.push({
          id: `${scope}:skill:${entry.name}`,
          kind: 'skill',
          name: frontmatter.name ?? fileName,
          description: frontmatter.description ?? firstBodyLine(body),
          scope,
          path: entryPath,
          relativePath: entry.name,
          format: 'markdown',
          ...(await fileMeta(entryPath)),
          ...(warnings.length ? { warnings } : {})
        })
      }
    }
  }

  await walk(directory, 0)
  return resources
}
