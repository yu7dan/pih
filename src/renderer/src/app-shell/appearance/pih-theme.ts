import { useSyncExternalStore } from 'react'

export const PIH_THEME_ATTRIBUTE = 'data-pih-theme'
export const PIH_THEME_STORAGE_KEY = 'pih.appearance.theme'

export const PIH_THEME_IDS = [
  'monochrome',
  'obsidian-dark',
  'warm-charcoal',
  'daylight-crystal',
  'warm-alabaster'
] as const

export type PihThemeId = (typeof PIH_THEME_IDS)[number]

export type PihThemeDefinition = {
  id: PihThemeId
  /** null follows the document light/dark scheme (Pih Monochrome). */
  base: 'light' | 'dark' | null
  /** Upstream Obsidian Prism palette origin, shown in Appearance attribution. */
  upstream: string
}

export const PIH_THEMES: readonly PihThemeDefinition[] = [
  { id: 'monochrome', base: null, upstream: 'Pih Monochrome (default)' },
  { id: 'obsidian-dark', base: 'dark', upstream: 'Obsidian Dark' },
  { id: 'warm-charcoal', base: 'dark', upstream: 'Warm Charcoal' },
  { id: 'daylight-crystal', base: 'light', upstream: 'Daylight Crystal' },
  { id: 'warm-alabaster', base: 'light', upstream: 'Warm Alabaster' }
]

const THEME_BY_ID = new Map(PIH_THEMES.map((theme) => [theme.id, theme]))
const THEME_ID_SET: ReadonlySet<string> = new Set(PIH_THEME_IDS)

export function isPihThemeId(value: unknown): value is PihThemeId {
  return typeof value === 'string' && THEME_ID_SET.has(value)
}

export function resolvePihThemeId(value: unknown): PihThemeId {
  return isPihThemeId(value) ? value : 'monochrome'
}

export function pihThemeBase(theme: PihThemeId): 'light' | 'dark' | null {
  return THEME_BY_ID.get(theme)?.base ?? null
}

/** A preset only paints while the document scheme matches its polarity; otherwise Monochrome. */
export function resolveAppliedPihTheme(theme: PihThemeId, dark: boolean): PihThemeId {
  const base = pihThemeBase(theme)
  if (base === null || base === (dark ? 'dark' : 'light')) {
    return theme
  }
  return 'monochrome'
}

type ThemeRoot = Pick<HTMLElement, 'setAttribute' | 'removeAttribute'>

export function applyPihTheme(
  theme: PihThemeId,
  options: { root?: ThemeRoot; dark?: boolean } = {}
): PihThemeId {
  const root = options.root ?? document.documentElement
  const resolved = options.dark === undefined ? theme : resolveAppliedPihTheme(theme, options.dark)
  root.setAttribute(PIH_THEME_ATTRIBUTE, resolved)
  return resolved
}

type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): ThemeStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readStoredPihTheme(storage: ThemeStorage | null = defaultStorage()): PihThemeId {
  try {
    return resolvePihThemeId(storage?.getItem(PIH_THEME_STORAGE_KEY))
  } catch {
    return 'monochrome'
  }
}

export function writeStoredPihTheme(
  theme: PihThemeId,
  storage: ThemeStorage | null = defaultStorage()
): void {
  try {
    storage?.setItem(PIH_THEME_STORAGE_KEY, theme)
  } catch {
    // Storage can be unavailable or full; the in-memory choice still applies for this session.
  }
}

let currentTheme: PihThemeId | null = null
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

function ensureInitialized(): PihThemeId {
  if (currentTheme === null) {
    currentTheme = readStoredPihTheme()
  }
  return currentTheme
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== null && event.key !== PIH_THEME_STORAGE_KEY) {
    return
  }
  const next = resolvePihThemeId(event.newValue)
  if (next !== ensureInitialized()) {
    currentTheme = next
    notify()
  }
}

let storageListenerInstalled = false

export function subscribePihTheme(listener: () => void): () => void {
  ensureInitialized()
  listeners.add(listener)
  if (!storageListenerInstalled && typeof window !== 'undefined') {
    storageListenerInstalled = true
    window.addEventListener('storage', handleStorageEvent)
  }
  return () => {
    listeners.delete(listener)
  }
}

export function getPihThemeSnapshot(): PihThemeId {
  return ensureInitialized()
}

export function setPihTheme(
  theme: PihThemeId,
  storage: ThemeStorage | null = defaultStorage()
): void {
  const next = resolvePihThemeId(theme)
  currentTheme = next
  writeStoredPihTheme(next, storage)
  notify()
}

/** Test seam: resets the module store before each case. */
export function resetPihThemeStoreForTests(value: PihThemeId | null = null): void {
  currentTheme = value
  listeners.clear()
}

export function usePihTheme(): readonly [PihThemeId, (theme: PihThemeId) => void] {
  const theme = useSyncExternalStore(
    subscribePihTheme,
    getPihThemeSnapshot,
    () => 'monochrome' as const
  )
  return [theme, setPihTheme] as const
}
