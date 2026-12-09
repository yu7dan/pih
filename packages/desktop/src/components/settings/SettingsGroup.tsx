import { type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SNAPPY, TACTILE_TAP } from "../primitives/index.js";

export interface SettingsGroupProps {
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Orca-style settings section card: title & optional description sit quietly
 * outside above the card; rows inside are separated by crisp 1px --border hairlines.
 */
export function SettingsGroup({
  title,
  description,
  action,
  children,
  className,
}: SettingsGroupProps) {
  return (
    <section
      className={["pi-settings-group", className ?? ""].filter(Boolean).join(" ")}
    >
      <div className="pi-settings-group__header">
        <div className="pi-settings-group__titles">
          <h3 className="pi-settings-group__title">{title}</h3>
          {description ? (
            <p className="pi-settings-group__description">{description}</p>
          ) : null}
        </div>
        {action ? <div className="pi-settings-group__action">{action}</div> : null}
      </div>
      <div className="pi-settings-card">{children}</div>
    </section>
  );
}

export interface SettingsRowProps {
  readonly label: ReactNode;
  readonly description?: ReactNode;
  readonly htmlFor?: string;
  readonly alignTop?: boolean;
  readonly stacked?: boolean;
  readonly children: ReactNode;
  readonly className?: string;
}

export function SettingsRow({
  label,
  description,
  htmlFor,
  alignTop = false,
  stacked = false,
  children,
  className,
}: SettingsRowProps) {
  const rowClasses = [
    "pi-settings-row",
    alignTop ? "pi-settings-row--top" : "",
    stacked ? "pi-settings-row--stacked" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rowClasses}>
      <div className="pi-settings-row__meta">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="pi-settings-row__label">
            {label}
          </label>
        ) : (
          <div className="pi-settings-row__label">{label}</div>
        )}
        {description ? (
          <div className="pi-settings-row__help">{description}</div>
        ) : null}
      </div>
      <div className="pi-settings-row__control">{children}</div>
    </div>
  );
}

export interface SettingsToggleProps {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly ariaLabel: string;
  readonly id?: string;
  readonly disabled?: boolean;
}

export function SettingsToggle({
  checked,
  onChange,
  ariaLabel,
  id,
  disabled = false,
}: SettingsToggleProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  return (
    <motion.button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      data-checked={checked ? "true" : "false"}
      className="pi-settings-toggle"
      whileTap={disabled || reducedMotion ? undefined : TACTILE_TAP}
      onClick={() => {
        if (!disabled) {
          onChange(!checked);
        }
      }}
    >
      <motion.span
        className="pi-settings-toggle__thumb"
        animate={{ x: checked ? 16 : 0 }}
        transition={transition}
      />
    </motion.button>
  );
}
