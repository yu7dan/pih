// Ported from Obsidian Prism (commit 41c40706, v1.1.0-beta.5, GPL-3.0-only, RMvdesi) — Modified for Pih on 2026-12-15
// Upstream: conv-aura.js (optics depth/scale helpers)

import type { AuraOptics } from './aura'

export function scaleAuraReach(reach: number): number {
  return Math.max(0.08, Math.min(0.98, Number(reach.toFixed(4))))
}

export function fillAuraOptics(
  out: AuraOptics,
  strength: number,
  reach: number,
  prism: number,
  surge: number,
  speed: number,
  semantic: AuraOptics['semantic'],
  frameMs: number
): AuraOptics {
  out.strength = strength
  out.reach = scaleAuraReach(reach)
  out.prism = prism
  out.surge = surge
  out.speed = speed
  out.semantic = semantic
  out.frameMs = frameMs
  return out
}

export function auraProgress(now: number, phaseAt: number, durationMs: number): number {
  return Math.min(1, Math.max(0, (now - phaseAt) / durationMs))
}

export function auraEaseOut(
  now: number,
  phaseAt: number,
  durationMs: number,
  power: number
): number {
  return 1 - (1 - auraProgress(now, phaseAt, durationMs)) ** power
}

export function emptyAuraOptics(): AuraOptics {
  return { strength: 0, reach: 0.16, prism: 0, surge: 0, speed: 0, semantic: 'none', frameMs: 110 }
}
