// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: adapted home-ripple-host mount pattern into a Pih React layer.
import { AmbientCanvas } from '@/components/ambient'
import { useMotionPreferences } from '@/components/ui/motion'
import { cn } from '@/lib/class-names'

/**
 * Opt-in ambient mount point for Pi-first landing/onboarding surfaces.
 * Reduced motion and `data-ambient-tier="off"` disable the layer; ripple stays opt-in.
 */
export function AppAmbientBackdrop({
  className,
  sessionState = 'idle'
}: {
  className?: string
  sessionState?: 'idle' | 'working' | 'needs-input' | 'error' | 'done'
}): React.JSX.Element | null {
  const { ambientTier, reducedMotion, reduceEffects } = useMotionPreferences()
  if (ambientTier === 'off') {
    return null
  }
  return (
    <AmbientCanvas
      tier={ambientTier}
      enabled
      interactive={false}
      palette="mono"
      sessionState={sessionState}
      reducedMotion={reducedMotion}
      still={reducedMotion || reduceEffects}
      className={cn('-z-10', className)}
    />
  )
}
