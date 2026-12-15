// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: motion-engine.js (prefersReducedMotion/getMotionTier tier semantics)

import * as React from 'react'

import { usePrefersReducedMotion } from '@/hooks/theme/usePrefersReducedMotion'
import {
  readDocumentAmbientTier,
  readDocumentMotionTier,
  readPrefersReducedMotion,
  readReduceEffects,
  subscribeMotionPreferences
} from '@/lib/motion/environment'
import type { AmbientTier, MotionTier } from '@/lib/motion/tiers'

export type MotionPreferences = {
  /** Effective tier after reduced-motion wins; `off` means commit final state. */
  motionTier: MotionTier
  /** Effective ambient tier; defaults to the full Prism ambient (`ultra`); reduced motion maps to `off`. */
  ambientTier: AmbientTier
  reducedMotion: boolean
  reduceEffects: boolean
}

type DocumentMotionPreferences = {
  motionTier: MotionTier
  ambientTier: AmbientTier
  reduceEffects: boolean
}

export function readMotionPreferences(documentOverride?: Document | null): MotionPreferences {
  const motionTier = readDocumentMotionTier(documentOverride)
  const ambientTier = readDocumentAmbientTier(documentOverride)
  const reduceEffects = readReduceEffects(documentOverride)
  const reducedMotion = readPrefersReducedMotion(false, documentOverride) || motionTier === 'off'
  return {
    motionTier: reducedMotion ? 'off' : motionTier,
    ambientTier: reducedMotion ? 'off' : ambientTier,
    reducedMotion,
    reduceEffects
  }
}

/** Subscribes to OS reduced-motion plus Pih `data-motion-tier` / `data-ambient-tier` / `data-reduce-effects`. */
export function useMotionPreferences(): MotionPreferences {
  const reduced = usePrefersReducedMotion()
  const [documentPrefs, setDocumentPrefs] = React.useState<DocumentMotionPreferences>(() => ({
    motionTier: readDocumentMotionTier(),
    ambientTier: readDocumentAmbientTier(),
    reduceEffects: readReduceEffects()
  }))

  React.useEffect(
    () =>
      subscribeMotionPreferences(() => {
        setDocumentPrefs({
          motionTier: readDocumentMotionTier(),
          ambientTier: readDocumentAmbientTier(),
          reduceEffects: readReduceEffects()
        })
      }),
    []
  )

  const reducedMotion = reduced || documentPrefs.motionTier === 'off'
  return {
    motionTier: reducedMotion ? 'off' : documentPrefs.motionTier,
    ambientTier: reducedMotion ? 'off' : documentPrefs.ambientTier,
    reducedMotion,
    reduceEffects: documentPrefs.reduceEffects
  }
}

export function useMotionTier(): MotionTier {
  return useMotionPreferences().motionTier
}
