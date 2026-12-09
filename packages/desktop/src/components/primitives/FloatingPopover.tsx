import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SNAPPY } from "./springs.js";

export type PopoverAlign = "start" | "center" | "end";
export type PopoverSide = "top" | "bottom";

export interface FloatingPopoverProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly trigger?: ReactNode;
  readonly children: ReactNode;
  readonly align?: PopoverAlign;
  readonly side?: PopoverSide;
  readonly sideOffset?: number;
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly anchorClassName?: string;
}

export function FloatingPopover({
  open,
  onOpenChange,
  trigger,
  children,
  align = "start",
  side = "bottom",
  sideOffset = 6,
  ariaLabel,
  className,
  anchorClassName,
}: FloatingPopoverProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && anchorRef.current && !anchorRef.current.contains(target)) {
        onOpenChange(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  const offsetStyle =
    side === "top"
      ? { marginBottom: `${sideOffset}px` }
      : { marginTop: `${sideOffset}px` };

  const enterY = side === "top" ? 4 : -4;
  const xOffset = align === "center" ? "-50%" : "0%";

  const popoverClassName = [
    "pi-popover",
    side === "top" ? "pi-popover--top" : "pi-popover--bottom",
    `pi-popover--align-${align}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={anchorRef}
      className={["pi-popover-anchor", anchorClassName ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      {trigger}
      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label={ariaLabel}
            className={popoverClassName}
            style={offsetStyle}
            initial={
              reducedMotion
                ? { opacity: 0, x: xOffset }
                : { opacity: 0, scale: 0.96, y: enterY, x: xOffset }
            }
            animate={
              reducedMotion
                ? { opacity: 1, x: xOffset }
                : { opacity: 1, scale: 1, y: 0, x: xOffset }
            }
            exit={
              reducedMotion
                ? { opacity: 0, x: xOffset }
                : { opacity: 0, scale: 0.96, y: enterY, x: xOffset }
            }
            transition={transition}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
