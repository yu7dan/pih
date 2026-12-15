import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const repoRoot = resolve(import.meta.dirname, '../../../..')

// Real upstream identifiers and attribution that remain part of the product contract.
const ALLOWED_ORCA_MENTIONS = [
  /orca-plugin\.json/,
  /orca-catalog\.json/,
  /orca-linear/,
  /orca-cli/,
  /orca_telemetry_disabled/,
  /command:orca-agent-view/,
  /\.orca\/issue-command/,
  /ORCA_[A-Z0-9_]+/,
  /\bGNOME Orca\b/,
  /\bOrca \(MIT\)/,
  /stablyai\/orca/
]

function findOrcaMentions(value: string): string[] {
  const hits: string[] = []
  for (const match of value.matchAll(/\bOrca\b/g)) {
    const index = match.index
    const context = value.slice(Math.max(0, index - 24), Math.min(value.length, index + 32))
    if (ALLOWED_ORCA_MENTIONS.some((pattern) => pattern.test(context))) {
      continue
    }
    hits.push(context.replaceAll('\n', ' '))
  }
  return hits
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function collectStringValues(value: unknown, path: string[] = [], out: [string, string][] = []) {
  if (typeof value === 'string') {
    out.push([path.join('.'), value])
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => collectStringValues(item, [...path, String(index)], out))
  } else if (isRecord(value)) {
    for (const key of Object.keys(value)) {
      collectStringValues(value[key], [...path, key], out)
    }
  }
  return out
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

describe('Pih brand copy', () => {
  it('keeps Orca out of every renderer and mobile English locale value', () => {
    const localeDir = join(repoRoot, 'src/renderer/src/i18n/locales')
    const files = readdirSync(localeDir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => join(localeDir, name))
    files.push(
      join(repoRoot, 'src/renderer/src/i18n/en-runtime-required.json'),
      join(repoRoot, 'mobile/src/i18n/locales/en.json')
    )

    const violations: string[] = []
    for (const file of files) {
      const catalog: unknown = JSON.parse(readFileSync(file, 'utf8'))
      for (const [keyPath, value] of collectStringValues(catalog)) {
        for (const hit of findOrcaMentions(value)) {
          violations.push(`${file}:${keyPath} → ${hit}`)
        }
        if (value.includes('~/.orca')) {
          violations.push(`${file}:${keyPath} → ~/.orca copy`)
        }
      }
    }

    expect(violations).toEqual([])
  })

  it('keeps Orca out of Pih-owned source copy and Help menu destinations', () => {
    const ownedCopyDirs = [
      'src/renderer/src/components/onboarding',
      'src/renderer/src/components/plugins/presentation',
      'src/renderer/src/components/plugins/dialogs',
      'src/renderer/src/components/plugins/page',
      'src/renderer/src/ssh'
    ]
    const ownedCopyFiles = [
      'src/renderer/src/components/sidebar/chrome/HelpMenuItems.tsx',
      'src/renderer/src/components/sidebar/chrome/help-links.ts',
      'src/renderer/src/components/settings/about/AboutPane.tsx',
      'src/renderer/src/components/settings/about/about-navigation.ts',
      'src/renderer/src/components/settings/about/about-search.ts',
      'src/shared/legal/pih-legal.ts',
      'src/renderer/src/main.tsx',
      'src/renderer/src/popout.tsx',
      'src/main/window/workspace-space-window.ts',
      'src/main/window/dashboard-popout-window.ts',
      'src/main/tray/mac-menu-bar-image.ts',
      'src/main/tray/mac-menu-bar-child.ts',
      'src/main/network/oauth-callback-page.ts',
      'src/main/network/loopback-callback.ts',
      'src/main/media/remote-file-preview-reader.ts',
      'src/preload/browser/extensions/web-store/browser-extension-web-store-wording.ts'
    ]
    const files = [...ownedCopyFiles]
    for (const dir of ownedCopyDirs) {
      for (const entry of readdirSync(join(repoRoot, dir), {
        recursive: true,
        withFileTypes: true
      })) {
        if (
          !entry.isFile() ||
          !/\.(ts|tsx)$/.test(entry.name) ||
          /\.(test|fixture)\.(ts|tsx)$/.test(entry.name)
        ) {
          continue
        }
        const parentPath = entry.parentPath ? entry.parentPath.slice(repoRoot.length + 1) : dir
        files.push(join(parentPath, entry.name))
      }
    }

    const legalAttributionFiles = new Set(['src/shared/legal/pih-legal.ts'])
    const violations: string[] = []
    for (const file of files) {
      const source = stripComments(readFileSync(join(repoRoot, file), 'utf8'))
      for (const hit of findOrcaMentions(source)) {
        violations.push(`${file} → ${hit}`)
      }
      if (source.includes('~/.orca')) {
        violations.push(`${file} → ~/.orca copy`)
      }
      if (
        /orca\.dev|discord\.gg\/fzjDKHxv8Q|x\.com\/orca_build/.test(source) ||
        (!legalAttributionFiles.has(file) && /stablyai\/orca/.test(source))
      ) {
        violations.push(`${file} → stale Orca destination`)
      }
    }

    expect(violations).toEqual([])
    const helpLinks = readFileSync(
      join(repoRoot, 'src/renderer/src/components/sidebar/chrome/help-links.ts'),
      'utf8'
    )
    expect(helpLinks).toContain('github.com/yu7dan/pih')
    expect(helpLinks).toContain('github.com/earendil-works/pi')
  })
})
