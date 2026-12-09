import { useCallback, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useWorkbenchLayout } from "../../state/index.js";
import { resolveSpring, SPRING_GENTLE } from "../primitives/index.js";
import { SettingsView } from "./SettingsView.js";
import "../../styles/settings.css";

export interface SettingsModalProps {
  /** Optional controlled open override; defaults to `useWorkbenchLayout().settingsOpen`. */
  readonly open?: boolean;
  /** Optional controlled close handler; defaults to `useWorkbenchLayout().setSettingsOpen(false)`. */
  readonly onClose?: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps = {}) {
  const { settingsOpen, setSettingsOpen } = useWorkbenchLayout();
  const reducedMotion = useReducedMotion();
  const springGentle = resolveSpring(SPRING_GENTLE, reducedMotion);

  const isOpen = open ?? settingsOpen;
  const handleClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else {
      setSettingsOpen(false);
    }
  }, [onClose, setSettingsOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleClose, isOpen]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="pi-settings-backdrop"
          className="pi-settings-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Pi Desktop Settings"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={springGentle}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleClose();
            }
          }}
        >
          <motion.div
            key="pi-settings-dialog"
            className="pi-settings-dialog"
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.965, y: 10 }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.975, y: 6 }
            }
            transition={springGentle}
          >
            <SettingsView onClose={handleClose} />
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
