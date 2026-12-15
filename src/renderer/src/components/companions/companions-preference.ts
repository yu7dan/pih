import { useSyncExternalStore } from 'react'
import { COMPANION_SPECIES, type CompanionSpecies } from './companion-art'

export const COMPANIONS_ENABLED_STORAGE_KEY = 'pih.companions.enabled'
export const COMPANION_SPECIES_STORAGE_KEY = 'pih.companions.species'
const COMPANIONS_PREFERENCE_EVENT = 'pih:companions-preference'

const DEFAULT_SPECIES: CompanionSpecies = 'crab'
const DEFAULT_COMPANIONS_ENABLED = true

function notify(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(COMPANIONS_PREFERENCE_EVENT))
  }
}

export function readCompanionsEnabled(): boolean {
  try {
    const stored = window.localStorage.getItem(COMPANIONS_ENABLED_STORAGE_KEY)
    return stored === null ? DEFAULT_COMPANIONS_ENABLED : stored !== '0'
  } catch {
    return DEFAULT_COMPANIONS_ENABLED
  }
}

export function setCompanionsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(COMPANIONS_ENABLED_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // Storage unavailable: notify anyway so live hooks settle on the default.
  }
  notify()
}

export function isCompanionSpecies(value: unknown): value is CompanionSpecies {
  return COMPANION_SPECIES.some((species) => species.id === value)
}

export function readCompanionSpecies(): CompanionSpecies {
  try {
    const stored = window.localStorage.getItem(COMPANION_SPECIES_STORAGE_KEY)
    return isCompanionSpecies(stored) ? stored : DEFAULT_SPECIES
  } catch {
    return DEFAULT_SPECIES
  }
}

export function setCompanionSpecies(species: CompanionSpecies): void {
  try {
    window.localStorage.setItem(COMPANION_SPECIES_STORAGE_KEY, species)
  } catch {
    // Storage unavailable: keep the default in memory via the notify path.
  }
  notify()
}

export function subscribeCompanionsPreference(listener: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined
  }
  const onStorage = (event: StorageEvent): void => {
    if (
      event.key === null ||
      event.key === COMPANIONS_ENABLED_STORAGE_KEY ||
      event.key === COMPANION_SPECIES_STORAGE_KEY
    ) {
      listener()
    }
  }
  window.addEventListener(COMPANIONS_PREFERENCE_EVENT, listener)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(COMPANIONS_PREFERENCE_EVENT, listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useCompanionsEnabled(): boolean {
  return useSyncExternalStore(
    subscribeCompanionsPreference,
    readCompanionsEnabled,
    () => DEFAULT_COMPANIONS_ENABLED
  )
}

export function useCompanionSpecies(): CompanionSpecies {
  return useSyncExternalStore(
    subscribeCompanionsPreference,
    readCompanionSpecies,
    () => DEFAULT_SPECIES
  )
}
