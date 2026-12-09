import { type KeyboardEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SNAPPY, TACTILE_TAP } from "./springs.js";

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: ReactNode;
  readonly icon?: ReactNode;
  readonly badge?: string | number;
  readonly disabled?: boolean;
  readonly title?: string;
}

export interface SegmentedControlProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly layoutId: string;
  readonly size?: "sm" | "md";
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly fullWidth?: boolean;
}

export function getNextSegmentedValue<T extends string>(
  options: readonly SegmentedOption<T>[],
  currentValue: T,
  direction: "next" | "prev" | "first" | "last",
): T {
  const enabled = options.filter((opt) => !opt.disabled);
  if (enabled.length === 0) return currentValue;

  if (direction === "first") {
    return enabled[0]?.value ?? currentValue;
  }
  if (direction === "last") {
    return enabled[enabled.length - 1]?.value ?? currentValue;
  }

  const currentIndex = enabled.findIndex((opt) => opt.value === currentValue);
  if (currentIndex === -1) {
    return enabled[0]?.value ?? currentValue;
  }

  const delta = direction === "next" ? 1 : -1;
  const nextIndex = (currentIndex + delta + enabled.length) % enabled.length;
  return enabled[nextIndex]?.value ?? currentValue;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = "sm",
  ariaLabel,
  className,
  fullWidth = false,
}: SegmentedControlProps<T>) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let direction: "next" | "prev" | "first" | "last" | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      direction = "next";
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      direction = "prev";
    } else if (event.key === "Home") {
      direction = "first";
    } else if (event.key === "End") {
      direction = "last";
    }

    if (!direction) return;
    event.preventDefault();
    const nextValue = getNextSegmentedValue(options, value, direction);
    if (nextValue !== value) {
      onChange(nextValue);
    }
  };

  const rootClassName = [
    "pi-segmented",
    size === "md" ? "pi-segmented--md" : "pi-segmented--sm",
    fullWidth ? "pi-segmented--full" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={rootClassName}
      onKeyDown={handleKeyDown}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <motion.button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={option.disabled}
            title={option.title}
            data-active={isActive ? "true" : "false"}
            className="pi-segmented__option"
            whileTap={option.disabled || reducedMotion ? undefined : TACTILE_TAP}
            transition={transition}
            onClick={() => {
              if (!option.disabled && option.value !== value) {
                onChange(option.value);
              }
            }}
          >
            {isActive ? (
              <motion.span
                layoutId={layoutId}
                className="pi-segmented__thumb"
                transition={transition}
              />
            ) : null}
            <span className="pi-segmented__content">
              {option.icon ? <span aria-hidden="true">{option.icon}</span> : null}
              <span>{option.label}</span>
              {option.badge !== undefined ? (
                <span className="pi-segmented__badge">{option.badge}</span>
              ) : null}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
