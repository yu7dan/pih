import type { TargetAndTransition, Transition } from "motion/react";

export interface SpringConfig {
  readonly type: "spring";
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
}

/** Pills, segmented thumbs, button presses — crisp tactile snap. */
export const SPRING_SNAPPY: SpringConfig = {
  type: "spring",
  stiffness: 520,
  damping: 36,
  mass: 0.8,
};

/** Layout list reflow, drawer width, popovers — fluid physical glide. */
export const SPRING_SMOOTH: SpringConfig = {
  type: "spring",
  stiffness: 380,
  damping: 34,
  mass: 0.9,
};

/** Collapsible panels, modals — calm weighted settle. */
export const SPRING_GENTLE: SpringConfig = {
  type: "spring",
  stiffness: 280,
  damping: 30,
  mass: 1,
};

/** Rolling odometer digits — brisk, zero-overshoot vertical roll. */
export const SPRING_ODOMETER: SpringConfig = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.7,
};

/** Checkbox fill & SVG checkmark draw — crisp micro-confirmation. */
export const SPRING_CHECK: SpringConfig = {
  type: "spring",
  stiffness: 500,
  damping: 28,
  mass: 0.7,
};

/** Universal tactile pointer-down compression. */
export const TACTILE_TAP: TargetAndTransition = {
  scale: 0.97,
};

/** Reduced-motion near-instant settle fallback. */
export const INSTANT_TRANSITION: Transition = {
  duration: 0.01,
};

export const SPRINGS = {
  snappy: SPRING_SNAPPY,
  smooth: SPRING_SMOOTH,
  gentle: SPRING_GENTLE,
  odometer: SPRING_ODOMETER,
  check: SPRING_CHECK,
} as const;

export type SpringPresetName = keyof typeof SPRINGS;

/**
 * Returns the calibrated spring transition or a near-instant fallback when
 * the user prefers reduced motion.
 */
export function resolveSpring(
  spring: SpringConfig,
  reducedMotion: boolean | null | undefined,
): Transition {
  return reducedMotion ? INSTANT_TRANSITION : spring;
}

/**
 * Computes the damping ratio zeta = damping / (2 * sqrt(stiffness * mass)).
 * Useful for verifying springs stay crisp and non-bouncy (zeta >= 0.7).
 */
export function computeDampingRatio(spring: SpringConfig): number {
  return spring.damping / (2 * Math.sqrt(spring.stiffness * spring.mass));
}
