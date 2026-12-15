// Ported from Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi — GPL-3.0-only.
// Modified for Pih on 2026-12-15: 2D SVG glass vial driven by Pi's real context percentage,
// with the accessible ring as the reduced-transparency/motion fallback.

import { useEffect, useId, useMemo, useRef } from 'react'
import type { NativeChatContextUsageSummary } from '../../../../../shared/native-chat/native-chat-context-usage-summary'
import { cn } from '@/lib/class-names'
import {
  CONTEXT_VIAL_WAVE_NODES,
  contextVialReadout,
  contextVialWavePath,
  createContextVialWaveField,
  type ContextVialReadout
} from './native-chat-context-vial-model'
import { useContextVialFallback, useContextVialMotion } from './native-chat-context-vial-motion'
import './native-chat-context-vial.css'

const RING_SIZE = 16
const RING_STROKE = 2
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const VIAL_WIDTH = 16
const VIAL_HEIGHT = 22
const VIAL_INNER_TOP = 4
const VIAL_INNER_BOTTOM = 19
const VIAL_INNER_HEIGHT = VIAL_INNER_BOTTOM - VIAL_INNER_TOP
const VIAL_TUBE_PATH =
  'M4.2 2.4h7.6a1.4 1.4 0 0 1 1.4 1.4v14.4a2.4 2.4 0 0 1-2.4 2.4H5.2a2.4 2.4 0 0 1-2.4-2.4V3.8a1.4 1.4 0 0 1 1.4-1.4Z'

function staticWavePath(surfaceY: number): string {
  const path: number[] = []
  for (let index = 0; index < CONTEXT_VIAL_WAVE_NODES; index += 1) {
    path.push(Math.sin((index / (CONTEXT_VIAL_WAVE_NODES - 1)) * Math.PI * 2) * 0.45)
  }
  return contextVialWavePath(path, VIAL_WIDTH, surfaceY)
}

function liquidSurfaceY(fraction: number): number {
  // Keep a sliver of glass when empty and a visible headspace when full.
  const usable = VIAL_INNER_HEIGHT
  return VIAL_INNER_TOP + (1 - Math.min(1, Math.max(0, fraction))) * usable
}

/** Glass capsule with a live-ish wave; falls back to the hairline ring under reduced optics/motion. */
export function NativeChatContextVial({
  usage,
  label,
  className,
  readout
}: {
  usage?: NativeChatContextUsageSummary
  /** Precomputed readout; avoids re-summarizing inside fixture/popover stamps. */
  readout?: ContextVialReadout
  label: string
  className?: string
}): React.JSX.Element {
  const computed = useMemo(
    () => readout ?? (usage ? contextVialReadout(usage) : null),
    [readout, usage]
  )
  const rootRef = useRef<HTMLSpanElement>(null)
  const waveRef = useRef<SVGPathElement>(null)
  const fractionRef = useRef(computed?.fraction ?? 0)
  const fallback = useContextVialFallback()
  const motionActive = useContextVialMotion(rootRef)
  const clipId = useId().replace(/:/g, '')
  const result = computed ?? {
    filledPercent: 0,
    fraction: 0,
    critical: false,
    tokens: null
  }

  useEffect(() => {
    fractionRef.current = result.fraction
  }, [result.fraction])

  useEffect(() => {
    if (fallback) {
      return
    }
    const wave = waveRef.current
    const surfaceY = liquidSurfaceY(result.fraction)
    if (!wave) {
      return
    }
    if (!motionActive) {
      wave.setAttribute('d', staticWavePath(surfaceY))
      return
    }
    const field = createContextVialWaveField(fractionRef.current)
    field.injectSlosh(0.35)
    let frame = 0
    let last = performance.now()
    const tick = (now: number): void => {
      const dt = (now - last) / 1000
      last = now
      field.setTargetFill(fractionRef.current)
      field.step(dt)
      wave.setAttribute(
        'd',
        contextVialWavePath(field.heights, VIAL_WIDTH, liquidSurfaceY(field.fill))
      )
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [fallback, motionActive, result.fraction])

  const surfaceY = liquidSurfaceY(result.fraction)
  const liquidHeight = Math.max(0, VIAL_INNER_BOTTOM + 2 - surfaceY)

  if (fallback) {
    return (
      <span
        ref={rootRef}
        data-native-chat-context-vial=""
        data-context-vial-render="ring"
        aria-hidden="true"
        className={cn('inline-flex items-center justify-center', className)}
      >
        <svg
          width={RING_SIZE}
          height={RING_SIZE}
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          className="-rotate-90"
        >
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={RING_STROKE}
            className="opacity-25"
          />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={RING_CIRCUMFERENCE * (1 - result.filledPercent / 100)}
            className={cn(
              'transition-[stroke-dashoffset,color] duration-[var(--motion-duration-slow)] ease-[var(--motion-ease-spring-soft)] motion-reduce:transition-none'
            )}
          />
        </svg>
      </span>
    )
  }

  return (
    <span
      ref={rootRef}
      data-native-chat-context-vial=""
      data-context-vial-render="vial"
      data-context-vial-fill={result.fraction.toFixed(3)}
      aria-label={label}
      role="img"
      className={cn('native-chat-vial', result.critical && 'native-chat-vial-critical', className)}
      data-motion-active={motionActive ? 'true' : 'false'}
    >
      <svg
        width={VIAL_WIDTH}
        height={VIAL_HEIGHT}
        viewBox={`0 0 ${VIAL_WIDTH} ${VIAL_HEIGHT}`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={VIAL_TUBE_PATH} />
          </clipPath>
        </defs>
        <path className="native-chat-vial-glass" d={VIAL_TUBE_PATH} />
        <g clipPath={`url(#${clipId})`}>
          <rect
            className="native-chat-vial-liquid"
            x="0"
            y={surfaceY}
            width={VIAL_WIDTH}
            height={liquidHeight}
          />
          <path ref={waveRef} className="native-chat-vial-wave" d={staticWavePath(surfaceY)} />
        </g>
        <path className="native-chat-vial-highlight" d="M2.7 4.2v10.4" />
        <path className="native-chat-vial-rim" d="M5.6 1.4h4.8" />
      </svg>
    </span>
  )
}
