import { type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_CHECK, TACTILE_TAP } from "./springs.js";

export interface TactileCheckboxProps {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly ariaLabel: string;
  readonly label?: ReactNode;
  readonly disabled?: boolean;
  readonly id?: string;
  readonly className?: string;
}

export function TactileCheckbox({
  checked,
  onChange,
  ariaLabel,
  label,
  disabled = false,
  id,
  className,
}: TactileCheckboxProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_CHECK, reducedMotion);

  const toggle = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  const control = (
    <motion.button
      id={id}
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      data-checked={checked ? "true" : "false"}
      className={["pi-checkbox", !label ? (className ?? "") : ""]
        .filter(Boolean)
        .join(" ")}
      whileTap={disabled || reducedMotion ? undefined : TACTILE_TAP}
      animate={
        reducedMotion
          ? undefined
          : { scale: checked ? [1, 1.06, 1] : 1 }
      }
      transition={transition}
      onClick={toggle}
    >
      <svg
        width="10"
        height="10"
        viewBox="0 0 12 12"
        fill="none"
        aria-hidden="true"
      >
        <motion.path
          d="M2.25 6.3L4.85 8.9L9.75 3.35"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{
            pathLength: checked ? 1 : 0,
            opacity: checked ? 1 : 0,
          }}
          transition={transition}
        />
      </svg>
    </motion.button>
  );

  if (!label) {
    return control;
  }

  return (
    <span
      className={[
        "pi-checkbox-wrap",
        disabled ? "pi-checkbox-wrap--disabled" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("button")) return;
        toggle();
      }}
    >
      {control}
      <span className="pi-checkbox__label">{label}</span>
    </span>
  );
}
