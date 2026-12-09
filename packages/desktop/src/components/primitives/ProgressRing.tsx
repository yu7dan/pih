import { motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SMOOTH } from "./springs.js";

export type ProgressRingTone = "neutral" | "success" | "warning";

export interface ProgressRingProps {
  /** Normalized progress in [0, 1]. */
  readonly progress: number;
  /** Optional discrete segment count (>= 2 renders a segmented checklist ring). */
  readonly segments?: number;
  /** Outer SVG diameter in pixels (default 18). */
  readonly size?: number;
  /** Ring stroke thickness in pixels (default 2). */
  readonly strokeWidth?: number;
  /** Spinning indeterminate arc for active commands/tools. */
  readonly indeterminate?: boolean;
  readonly tone?: ProgressRingTone;
  readonly className?: string;
  readonly ariaLabel?: string;
}

export interface RingSegmentArc {
  readonly index: number;
  readonly filledFraction: number;
  readonly dashArray: string;
  readonly dashOffset: number;
}

export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.max(0, Math.min(1, progress));
}

export function computeRingSegments(
  progress: number,
  segments: number,
  radius: number,
  strokeWidth: number,
): RingSegmentArc[] {
  const count = Math.max(2, Math.floor(segments));
  const clamped = clampProgress(progress);
  const circumference = 2 * Math.PI * radius;
  const gapLength = Math.max(strokeWidth * 1.35, 2.2);
  const rawArcLength = circumference / count - gapLength;
  const arcLength = Math.max(rawArcLength, 1);
  const pitch = circumference / count;

  const arcs: RingSegmentArc[] = [];
  for (let i = 0; i < count; i += 1) {
    const startThreshold = i / count;
    const endThreshold = (i + 1) / count;
    let filledFraction = 0;
    if (clamped >= endThreshold) {
      filledFraction = 1;
    } else if (clamped > startThreshold) {
      filledFraction = (clamped - startThreshold) * count;
    }

    arcs.push({
      index: i,
      filledFraction: clampProgress(filledFraction),
      dashArray: `${arcLength.toFixed(3)} ${(circumference - arcLength).toFixed(3)}`,
      dashOffset: -i * pitch,
    });
  }
  return arcs;
}

export function ProgressRing({
  progress,
  segments,
  size = 18,
  strokeWidth = 2,
  indeterminate = false,
  tone = "neutral",
  className,
  ariaLabel,
}: ProgressRingProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SMOOTH, reducedMotion);

  const clamped = clampProgress(progress);
  const center = size / 2;
  const radius = Math.max(1, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;

  const isSegmented = !indeterminate && segments !== undefined && segments >= 2;
  const segmentArcs = isSegmented
    ? computeRingSegments(clamped, segments, radius, strokeWidth)
    : [];

  const rootClassName = [
    "pi-progress-ring",
    `pi-progress-ring--${tone}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : Math.round(clamped * 100)}
      className={rootClassName}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={[
          "pi-progress-ring__svg",
          indeterminate ? "pi-progress-ring__svg--spin" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-hidden="true"
      >
        <g transform={`rotate(-90 ${center} ${center})`}>
          {indeterminate ? (
            <>
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                className="pi-progress-ring__track"
              />
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${(circumference * 0.3).toFixed(3)} ${(circumference * 0.7).toFixed(3)}`}
                className="pi-progress-ring__indicator"
              />
            </>
          ) : isSegmented ? (
            segmentArcs.map((seg) => (
              <g key={seg.index}>
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  className="pi-progress-ring__track"
                />
                <motion.circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  className="pi-progress-ring__indicator"
                  initial={false}
                  animate={{ opacity: seg.filledFraction }}
                  transition={transition}
                />
              </g>
            ))
          ) : (
            <>
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                className="pi-progress-ring__track"
              />
              <motion.circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                className="pi-progress-ring__indicator"
                initial={false}
                animate={{ pathLength: clamped, opacity: clamped > 0 ? 1 : 0 }}
                transition={transition}
              />
            </>
          )}
        </g>
      </svg>
    </span>
  );
}
