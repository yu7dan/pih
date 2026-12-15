import { afterEach, describe, expect, it } from 'vitest'
import {
  PIH_THEMES,
  PIH_THEME_ATTRIBUTE,
  PIH_THEME_STORAGE_KEY,
  applyPihTheme,
  getPihThemeSnapshot,
  pihThemeBase,
  readStoredPihTheme,
  resetPihThemeStoreForTests,
  resolveAppliedPihTheme,
  resolvePihThemeId,
  setPihTheme,
  subscribePihTheme,
  writeStoredPihTheme
} from './pih-theme'

afterEach(() => {
  resetPihThemeStoreForTests()
})

function memoryStorage(initial: Record<string, string> = {}): {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
} {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    }
  }
}

function fakeRoot(): {
  attributes: Map<string, string>
  setAttribute: (name: string, value: string) => void
  removeAttribute: (name: string) => void
} {
  const attributes = new Map<string, string>()
  return {
    attributes,
    setAttribute: (name, value) => {
      attributes.set(name, value)
    },
    removeAttribute: (name) => {
      attributes.delete(name)
    }
  }
}

describe('Pih theme presets', () => {
  it('defaults to Pih Monochrome and ships the four Prism-derived palettes', () => {
    expect(PIH_THEMES.map((theme) => theme.id)).toEqual([
      'monochrome',
      'obsidian-dark',
      'warm-charcoal',
      'daylight-crystal',
      'warm-alabaster'
    ])
    expect(pihThemeBase('monochrome')).toBeNull()
    expect(pihThemeBase('obsidian-dark')).toBe('dark')
    expect(pihThemeBase('warm-charcoal')).toBe('dark')
    expect(pihThemeBase('daylight-crystal')).toBe('light')
    expect(pihThemeBase('warm-alabaster')).toBe('light')
    expect(resolvePihThemeId('unknown')).toBe('monochrome')
    expect(resolvePihThemeId(null)).toBe('monochrome')
  })

  it('paints a preset only while the document scheme matches its polarity', () => {
    expect(resolveAppliedPihTheme('obsidian-dark', true)).toBe('obsidian-dark')
    expect(resolveAppliedPihTheme('obsidian-dark', false)).toBe('monochrome')
    expect(resolveAppliedPihTheme('warm-charcoal', false)).toBe('monochrome')
    expect(resolveAppliedPihTheme('daylight-crystal', false)).toBe('daylight-crystal')
    expect(resolveAppliedPihTheme('warm-alabaster', true)).toBe('monochrome')
    expect(resolveAppliedPihTheme('monochrome', true)).toBe('monochrome')
    expect(resolveAppliedPihTheme('monochrome', false)).toBe('monochrome')
  })

  it('writes the resolved preset to the document attribute', () => {
    const root = fakeRoot()
    expect(applyPihTheme('daylight-crystal', { root, dark: false })).toBe('daylight-crystal')
    expect(root.attributes.get(PIH_THEME_ATTRIBUTE)).toBe('daylight-crystal')
    expect(applyPihTheme('daylight-crystal', { root, dark: true })).toBe('monochrome')
    expect(root.attributes.get(PIH_THEME_ATTRIBUTE)).toBe('monochrome')
  })

  it('persists the chosen preset and notifies subscribers', () => {
    const storage = memoryStorage()
    const notifications: string[] = []
    const unsubscribe = subscribePihTheme(() => notifications.push(getPihThemeSnapshot()))
    setPihTheme('warm-charcoal', storage)
    expect(getPihThemeSnapshot()).toBe('warm-charcoal')
    expect(readStoredPihTheme(storage)).toBe('warm-charcoal')
    expect(notifications).toEqual(['warm-charcoal'])
    unsubscribe()
    setPihTheme('daylight-crystal', storage)
    expect(notifications).toEqual(['warm-charcoal'])
    writeStoredPihTheme('obsidian-dark', storage)
    expect(readStoredPihTheme(storage)).toBe('obsidian-dark')
    expect(storage.getItem(PIH_THEME_STORAGE_KEY)).toBe('obsidian-dark')
  })
})
