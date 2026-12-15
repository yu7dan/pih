// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: adapted home-ripple-host mount pattern into a Pih React layer.
import { useEffect, useState } from 'react'
import {
  AmbientCanvas,
  parseCssColorToRgb,
  type AmbientColors,
  type Rgb
} from '@/components/ambient'
import { useMotionPreferences } from '@/components/ui/motion'
import { cn } from '@/lib/class-names'

type AmbientTheme = {
  dark: boolean
  colors: Partial<AmbientColors>
}

function sameRgb(left: Rgb | undefined, right: Rgb | undefined): boolean {
  return left?.[0] === right?.[0] && left?.[1] === right?.[1] && left?.[2] === right?.[2]
}

function sameTheme(left: AmbientTheme, right: AmbientTheme): boolean {
  return (
    left.dark === right.dark &&
    sameRgb(left.colors.ink, right.colors.ink) &&
    sameRgb(left.colors.wave, right.colors.wave)
  )
}

function readAmbientTheme(): AmbientTheme {
  if (typeof document === 'undefined') {
    return { dark: false, colors: {} }
  }
  const root = document.documentElement
  const dark = root.classList.contains('dark')
  if (typeof getComputedStyle !== 'function') {
    return { dark, colors: {} }
  }
  const styles = getComputedStyle(root)
  const ink =
    parseCssColorToRgb(styles.getPropertyValue('--muted-foreground')) ??
    parseCssColorToRgb(styles.getPropertyValue('--foreground'))
  const wave =
    parseCssColorToRgb(styles.getPropertyValue('--primary')) ??
    parseCssColorToRgb(styles.getPropertyValue('--text-link')) ??
    parseCssColorToRgb(styles.getPropertyValue('--ring'))
  const colors: Partial<AmbientColors> = {}
  if (ink) {
    colors.ink = ink
  }
  if (wave) {
    colors.wave = wave
  }
  return { dark, colors }
}

function useAmbientTheme(): AmbientTheme {
  const [theme, setTheme] = useState<AmbientTheme>(() => readAmbientTheme())

  useEffect(() => {
    const sync = (): void => {
      const next = readAmbientTheme()
      setTheme((current) => (sameTheme(current, next) ? current : next))
    }
    sync()
    const root = document.documentElement
    const observer = typeof MutationObserver === 'function' ? new MutationObserver(sync) : null
    observer?.observe(root, {
      attributes: true,
      attributeFilter: ['class', 'data-pih-theme', 'style']
    })
    const media =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null
    media?.addEventListener?.('change', sync)
    return () => {
      observer?.disconnect()
      media?.removeEventListener?.('change', sync)
    }
  }, [])

  return theme
}

/**
 * Persistent ambient layer for Pih surfaces. Full Prism palette, pointer ripple and
 * theme-derived colors are on by default; reduced motion turns it off, reduced effects
 * and reduced transparency still it, and `data-ambient-tier="off"` disables it.
 */
export function AppAmbientBackdrop({
  className,
  sessionState = 'idle'
}: {
  className?: string
  sessionState?: 'idle' | 'working' | 'needs-input' | 'error' | 'done'
}): React.JSX.Element | null {
  const { ambientTier, reducedMotion, reduceEffects } = useMotionPreferences()
  const theme = useAmbientTheme()
  if (ambientTier === 'off') {
    return null
  }
  return (
    <AmbientCanvas
      tier={ambientTier}
      enabled
      interactive
      palette="prism"
      colors={theme.colors}
      dark={theme.dark}
      sessionState={sessionState}
      reducedMotion={reducedMotion}
      still={reducedMotion || reduceEffects}
      className={cn('-z-10', className)}
    />
  )
}
