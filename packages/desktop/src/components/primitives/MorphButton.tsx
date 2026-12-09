import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { AlertTriangle, Check, Loader2, XCircle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SNAPPY, TACTILE_TAP } from "./springs.js";

export type MorphButtonState =
  | "idle"
  | "loading"
  | "success"
  | "confirm"
  | "error";

export type MorphButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "destructive";

export type MorphButtonSize = "sm" | "md";

export interface MorphButtonProps {
  readonly state?: MorphButtonState;
  readonly variant?: MorphButtonVariant;
  readonly size?: MorphButtonSize;
  readonly idleLabel: ReactNode;
  readonly loadingLabel?: ReactNode;
  readonly successLabel?: ReactNode;
  readonly confirmLabel?: ReactNode;
  readonly errorLabel?: ReactNode;
  readonly idleIcon?: ReactNode;
  readonly loadingIcon?: ReactNode;
  readonly successIcon?: ReactNode;
  readonly confirmIcon?: ReactNode;
  readonly errorIcon?: ReactNode;
  /**
   * When true and `state` is idle, clicking transitions the button into an
   * inline "Confirm?" state; clicking a second time fires `onClick`. Auto-resets
   * after `confirmTimeoutMs` (default 3000ms) or on Escape.
   */
  readonly requireConfirm?: boolean;
  readonly confirmTimeoutMs?: number;
  readonly onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  readonly onConfirmCancel?: () => void;
  readonly disabled?: boolean;
  readonly type?: "button" | "submit" | "reset";
  readonly title?: string;
  readonly ariaLabel?: string;
  readonly className?: string;
}

export type MorphButtonClickAction =
  | "ignore"
  | "enter-confirm"
  | "execute";

export function resolveMorphButtonEffectiveState(
  controlledState: MorphButtonState,
  internalConfirming: boolean,
): MorphButtonState {
  if (controlledState === "idle" && internalConfirming) {
    return "confirm";
  }
  return controlledState;
}

export function getMorphButtonClickAction(
  effectiveState: MorphButtonState,
  requireConfirm: boolean,
  disabled: boolean,
): MorphButtonClickAction {
  if (disabled || effectiveState === "loading") {
    return "ignore";
  }
  if (requireConfirm && effectiveState === "idle") {
    return "enter-confirm";
  }
  return "execute";
}

export function MorphButton({
  state = "idle",
  variant = "primary",
  size = "md",
  idleLabel,
  loadingLabel = "Working…",
  successLabel = "Done",
  confirmLabel = "Confirm?",
  errorLabel = "Failed",
  idleIcon,
  loadingIcon,
  successIcon,
  confirmIcon,
  errorIcon,
  requireConfirm = false,
  confirmTimeoutMs = 3000,
  onClick,
  onConfirmCancel,
  disabled = false,
  type = "button",
  title,
  ariaLabel,
  className,
}: MorphButtonProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const [internalConfirming, setInternalConfirming] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearConfirmTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelConfirm = useCallback(() => {
    clearConfirmTimer();
    setInternalConfirming((wasConfirming) => {
      if (wasConfirming) {
        onConfirmCancel?.();
      }
      return false;
    });
  }, [clearConfirmTimer, onConfirmCancel]);

  useEffect(() => {
    if (state !== "idle") {
      clearConfirmTimer();
      setInternalConfirming(false);
    }
  }, [state, clearConfirmTimer]);

  useEffect(() => clearConfirmTimer, [clearConfirmTimer]);

  const effectiveState = resolveMorphButtonEffectiveState(
    state,
    internalConfirming,
  );
  const isDisabled = disabled || effectiveState === "loading";

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const action = getMorphButtonClickAction(
      effectiveState,
      requireConfirm,
      disabled,
    );
    if (action === "ignore") {
      event.preventDefault();
      return;
    }
    if (action === "enter-confirm") {
      event.preventDefault();
      clearConfirmTimer();
      setInternalConfirming(true);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setInternalConfirming(false);
        onConfirmCancel?.();
      }, confirmTimeoutMs);
      return;
    }

    clearConfirmTimer();
    setInternalConfirming(false);
    onClick?.(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && internalConfirming) {
      event.preventDefault();
      event.stopPropagation();
      cancelConfirm();
    }
  };

  const iconSize = size === "sm" ? 13 : 14;

  let activeLabel: ReactNode = idleLabel;
  let activeIcon: ReactNode = idleIcon;

  switch (effectiveState) {
    case "loading":
      activeLabel = loadingLabel;
      activeIcon = loadingIcon ?? (
        <Loader2 size={iconSize} strokeWidth={1.75} className="pi-spin" />
      );
      break;
    case "success":
      activeLabel = successLabel;
      activeIcon = successIcon ?? <Check size={iconSize} strokeWidth={2} />;
      break;
    case "confirm":
      activeLabel = confirmLabel;
      activeIcon = confirmIcon ?? (
        <AlertTriangle size={iconSize} strokeWidth={1.75} />
      );
      break;
    case "error":
      activeLabel = errorLabel;
      activeIcon = errorIcon ?? <XCircle size={iconSize} strokeWidth={1.75} />;
      break;
    case "idle":
    default:
      activeLabel = idleLabel;
      activeIcon = idleIcon;
      break;
  }

  const rootClassName = [
    "pi-morph-btn",
    `pi-morph-btn--${variant}`,
    `pi-morph-btn--${size}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <motion.button
      type={type}
      layout={reducedMotion ? false : "size"}
      transition={transition}
      whileTap={isDisabled || reducedMotion ? undefined : TACTILE_TAP}
      disabled={isDisabled}
      title={title}
      aria-label={ariaLabel}
      aria-busy={effectiveState === "loading" ? true : undefined}
      data-state={effectiveState}
      className={rootClassName}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={effectiveState}
          className="pi-morph-btn__inner"
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 6, filter: "blur(2px)" }
          }
          animate={
            reducedMotion
              ? { opacity: 1 }
              : { opacity: 1, y: 0, filter: "blur(0px)" }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: -6, filter: "blur(2px)" }
          }
          transition={transition}
        >
          {activeIcon ? (
            <span className="pi-morph-btn__icon" aria-hidden="true">
              {activeIcon}
            </span>
          ) : null}
          <span>{activeLabel}</span>
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
