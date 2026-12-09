import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_ODOMETER } from "./springs.js";

export interface OdometerToken {
  readonly kind: "digit" | "static";
  readonly char: string;
  readonly slotKey: string;
}

export interface OdometerNumberProps {
  readonly value: number | string;
  readonly prefix?: string;
  readonly suffix?: string;
  readonly className?: string;
  readonly ariaLabel?: string;
}

const DIGIT_RE = /^[0-9]$/;

/**
 * Splits a numeric or formatted value into stable right-aligned digit slots
 * and static separators so transitions like 9 -> 10 or 4.2 -> 4.3 roll
 * individual columns smoothly instead of shifting unrelated slots.
 */
export function tokenizeOdometerValue(value: number | string): OdometerToken[] {
  const raw = String(value);
  if (raw.length === 0) return [];

  const dotIndex = raw.indexOf(".");
  const intPart = dotIndex === -1 ? raw : raw.slice(0, dotIndex);
  const fracPart = dotIndex === -1 ? "" : raw.slice(dotIndex + 1);

  const tokens: OdometerToken[] = [];

  // Count integer digits so right-most digit always gets key "int-0".
  let totalIntDigits = 0;
  for (let i = 0; i < intPart.length; i += 1) {
    const ch = intPart[i];
    if (ch !== undefined && DIGIT_RE.test(ch)) {
      totalIntDigits += 1;
    }
  }

  let seenIntDigits = 0;
  let seenSeparators = 0;
  for (let i = 0; i < intPart.length; i += 1) {
    const ch = intPart[i] ?? "";
    if (DIGIT_RE.test(ch)) {
      const placeFromRight = totalIntDigits - 1 - seenIntDigits;
      seenIntDigits += 1;
      tokens.push({
        kind: "digit",
        char: ch,
        slotKey: `int-${placeFromRight}`,
      });
    } else if (ch === ",") {
      const remainingDigits = totalIntDigits - seenIntDigits;
      tokens.push({
        kind: "static",
        char: ch,
        slotKey: `comma-${remainingDigits}`,
      });
    } else {
      tokens.push({
        kind: "static",
        char: ch,
        slotKey: `pre-${seenSeparators}-${ch}`,
      });
      seenSeparators += 1;
    }
  }

  if (dotIndex !== -1) {
    tokens.push({
      kind: "static",
      char: ".",
      slotKey: "decimal-dot",
    });

    let seenFracDigits = 0;
    let seenFracStatic = 0;
    for (let i = 0; i < fracPart.length; i += 1) {
      const ch = fracPart[i] ?? "";
      if (DIGIT_RE.test(ch)) {
        tokens.push({
          kind: "digit",
          char: ch,
          slotKey: `frac-${seenFracDigits}`,
        });
        seenFracDigits += 1;
      } else {
        tokens.push({
          kind: "static",
          char: ch,
          slotKey: `post-${seenFracStatic}-${ch}`,
        });
        seenFracStatic += 1;
      }
    }
  }

  return tokens;
}

function parseNumericMagnitude(value: number | string): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = value.replace(/,/g, "");
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number.parseFloat(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function OdometerNumber({
  value,
  prefix,
  suffix,
  className,
  ariaLabel,
}: OdometerNumberProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_ODOMETER, reducedMotion);

  const numericValue = useMemo(() => parseNumericMagnitude(value), [value]);
  const prevNumericRef = useRef<number | null>(numericValue);

  const direction = useMemo<1 | -1>(() => {
    const prev = prevNumericRef.current;
    if (prev !== null && numericValue !== null && numericValue < prev) {
      return -1;
    }
    return 1;
  }, [numericValue]);

  useEffect(() => {
    prevNumericRef.current = numericValue;
  }, [numericValue]);

  const tokens = useMemo(() => tokenizeOdometerValue(value), [value]);
  const fullText = `${prefix ?? ""}${String(value)}${suffix ?? ""}`;
  const rootClassName = ["pi-odometer", "pi-tabular", className ?? ""]
    .filter(Boolean)
    .join(" ");

  if (reducedMotion) {
    return (
      <span className={rootClassName} aria-label={ariaLabel ?? fullText}>
        {fullText}
      </span>
    );
  }

  const enterY = direction === 1 ? "65%" : "-65%";
  const exitY = direction === 1 ? "-65%" : "65%";

  return (
    <span className={rootClassName} aria-label={ariaLabel ?? fullText}>
      <span className="pi-sr-only">{fullText}</span>
      {prefix ? (
        <span className="pi-odometer__affix" aria-hidden="true">
          {prefix}
        </span>
      ) : null}
      <span className="pi-odometer__digits" aria-hidden="true">
        {tokens.map((token) =>
          token.kind === "digit" ? (
            <span key={token.slotKey} className="pi-odometer__slot">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={`${token.slotKey}-${token.char}`}
                  className="pi-odometer__char"
                  initial={{ y: enterY, opacity: 0, filter: "blur(1.5px)" }}
                  animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
                  exit={{ y: exitY, opacity: 0, filter: "blur(1.5px)" }}
                  transition={transition}
                >
                  {token.char}
                </motion.span>
              </AnimatePresence>
            </span>
          ) : (
            <span key={token.slotKey} className="pi-odometer__static">
              {token.char}
            </span>
          ),
        )}
      </span>
      {suffix ? (
        <span className="pi-odometer__affix" aria-hidden="true">
          {suffix}
        </span>
      ) : null}
    </span>
  );
}
