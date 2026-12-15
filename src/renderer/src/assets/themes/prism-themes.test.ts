import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { contrastRatio, hexToRgb } from '../../../../shared/color/rgba-contrast'

const readThemeFile = (name: string): string =>
  readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), 'utf8')

const palettesCss = readThemeFile('prism-palettes.css')
const opticsCss = readThemeFile('prism-optics.css')
const previewsCss = readThemeFile('prism-theme-previews.css')

const THEME_KEYS = ['obsidian-dark', 'warm-charcoal', 'daylight-crystal', 'warm-alabaster'] as const

/** Extracts one `[data-pih-theme='<id>']` declaration block's custom properties. */
function themeTokens(id: string): Record<string, string> {
  const marker = `[data-pih-theme='${id}']`
  const start = palettesCss.indexOf(marker)
  if (start === -1) {
    throw new Error(`Missing palette block for ${id}`)
  }
  const open = palettesCss.indexOf('{', start)
  let depth = 0
  let end = open
  for (let index = open; index < palettesCss.length; index += 1) {
    if (palettesCss[index] === '{') {
      depth += 1
    }
    if (palettesCss[index] === '}') {
      depth -= 1
      if (depth === 0) {
        end = index
        break
      }
    }
  }
  const block = palettesCss.slice(open + 1, end)
  const tokens: Record<string, string> = {}
  for (const match of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].replace(/\s+/g, ' ').trim()
  }
  return tokens
}

function ratio(tokens: Record<string, string>, foreground: string, background: string): number {
  const fg = tokens[foreground]
  const bg = tokens[background]
  if (!fg?.startsWith('#') || !bg?.startsWith('#')) {
    throw new Error(`Expected hex tokens for ${foreground} / ${background}`)
  }
  return contrastRatio(hexToRgb(fg), hexToRgb(bg))
}

const CONTRAST_PAIRS: readonly [string, string][] = [
  ['--foreground', '--background'],
  ['--foreground', '--card'],
  ['--foreground', '--popover'],
  ['--card-foreground', '--card'],
  ['--popover-foreground', '--popover'],
  ['--primary-foreground', '--primary'],
  ['--secondary-foreground', '--secondary'],
  ['--muted-foreground', '--background'],
  ['--muted-foreground', '--card'],
  ['--muted-foreground', '--popover'],
  ['--accent-foreground', '--accent'],
  ['--sidebar-foreground', '--sidebar'],
  ['--worktree-sidebar-foreground', '--worktree-sidebar'],
  ['--destructive-foreground', '--destructive'],
  ['--status-success', '--background'],
  ['--status-warning', '--background'],
  ['--callout-note', '--background'],
  ['--callout-note', '--card'],
  ['--text-link', '--background']
]

const REQUIRED_THEME_TOKENS = [
  '--background',
  '--foreground',
  '--card',
  '--popover',
  '--primary',
  '--primary-foreground',
  '--muted-foreground',
  '--border',
  '--ring',
  '--sidebar',
  '--worktree-sidebar',
  '--floating-surface',
  '--dialog-surface',
  '--floating-shadow-glass',
  '--dialog-shadow',
  '--menu-shadow',
  '--pih-glass-blur',
  '--pih-glass-tint',
  '--pih-glass-filter',
  '--pih-light-edge',
  '--pih-rim-gradient',
  '--pih-rim-opacity',
  '--pih-smoked-surface',
  '--pih-cut-gradient',
  '--pih-cut-glow'
]

describe('Prism-derived theme palettes', () => {
  it.each(THEME_KEYS)('%s defines the full Pih semantic + material contract', (id) => {
    const tokens = themeTokens(id)
    for (const token of REQUIRED_THEME_TOKENS) {
      expect(tokens[token], `${id} missing ${token}`).toBeTruthy()
    }
    expect(Number(tokens['--pih-rim-opacity'])).toBeGreaterThan(0)
    // No rainbow chrome: rims stay linear single-hue gradients.
    expect(tokens['--pih-rim-gradient']).toContain('linear-gradient')
    expect(tokens['--pih-rim-gradient']).not.toContain('conic-gradient')
  })

  it.each(THEME_KEYS)('%s keeps text and state colors at AA contrast', (id) => {
    const tokens = themeTokens(id)
    for (const [foreground, background] of CONTRAST_PAIRS) {
      expect(
        ratio(tokens, foreground, background),
        `${id}: ${foreground} on ${background}`
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps theme CSS free of Prism host selectors and !important overrides', () => {
    for (const css of [palettesCss, opticsCss, previewsCss]) {
      expect(css).not.toContain('data-ag-cs')
      expect(css).not.toContain('__agPrism')
      expect(css).not.toContain('!important')
    }
    for (const css of [palettesCss, opticsCss, previewsCss]) {
      expect(css).toContain('Ported from Obsidian Prism')
      expect(css).toContain('GPL-3.0-only')
      expect(css).toContain('Modified for Pih on 2026-12-15')
    }
  })
})

describe('Optical material layer', () => {
  it('keeps Monochrome neutral and supplies solid reduced-transparency fallbacks', () => {
    expect(opticsCss).toContain('--pih-rim-opacity: 0;')
    expect(opticsCss).toContain('--pih-smoked-sheen: none;')
    expect(opticsCss).toContain('@media (prefers-reduced-transparency: reduce)')
    expect(opticsCss).toContain('[data-pih-reduced-transparency]')
    expect(opticsCss).toContain('--pih-glass-filter: none;')
    expect(opticsCss).toContain('--pih-glass-tint: var(--popover);')
    expect(opticsCss).toContain('backdrop-filter: var(--pih-glass-filter);')
    expect(opticsCss).not.toContain('backdrop-filter: blur(')
  })
})
