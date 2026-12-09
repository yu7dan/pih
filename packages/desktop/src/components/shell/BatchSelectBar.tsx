import { Trash2, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  OdometerNumber,
  resolveSpring,
  SPRING_SNAPPY,
  TACTILE_TAP,
} from "../primitives/index.js";

export interface BatchSelectBarProps {
  readonly open: boolean;
  readonly selectedCount: number;
  readonly allSelected: boolean;
  readonly hasVisibleSessions: boolean;
  readonly isDeleting?: boolean;
  readonly onToggleSelectAll: () => void;
  readonly onDeleteSelected: () => void;
  readonly onCancel: () => void;
}

export function BatchSelectBar({
  open,
  selectedCount,
  allSelected,
  hasVisibleSessions,
  isDeleting = false,
  onToggleSelectAll,
  onDeleteSelected,
  onCancel,
}: BatchSelectBarProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          key="batch-select-bar"
          className="pi-batch-bar"
          role="region"
          aria-label="Batch session selection"
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, height: 0, y: -4 }
          }
          animate={
            reducedMotion
              ? { opacity: 1 }
              : { opacity: 1, height: "auto", y: 0 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, height: 0, y: -4 }
          }
          transition={transition}
        >
          <div className="pi-batch-bar__inner">
            <div className="pi-batch-bar__count">
              <OdometerNumber
                value={selectedCount}
                className="pi-batch-bar__num"
                ariaLabel={`${selectedCount} selected`}
              />
              <span className="pi-batch-bar__label">selected</span>
            </div>

            <div className="pi-batch-bar__actions">
              {hasVisibleSessions ? (
                <button
                  type="button"
                  className="pi-batch-bar__text-btn pi-interactive"
                  onClick={onToggleSelectAll}
                  disabled={isDeleting}
                >
                  {allSelected ? "None" : "All"}
                </button>
              ) : null}

              <motion.button
                type="button"
                className="pi-batch-bar__delete-btn"
                disabled={selectedCount === 0 || isDeleting}
                whileTap={
                  selectedCount === 0 || isDeleting || reducedMotion
                    ? undefined
                    : TACTILE_TAP
                }
                transition={transition}
                onClick={onDeleteSelected}
                title={
                  selectedCount > 0
                    ? `Delete ${selectedCount} selected session${selectedCount === 1 ? "" : "s"}`
                    : "Select sessions to delete"
                }
              >
                <Trash2 size={12} strokeWidth={1.65} aria-hidden="true" />
                <span>{isDeleting ? "Deleting…" : "Delete"}</span>
              </motion.button>

              <button
                type="button"
                className="pi-batch-bar__close-btn pi-interactive"
                onClick={onCancel}
                disabled={isDeleting}
                title="Exit selection mode (Esc)"
                aria-label="Cancel selection"
              >
                <X size={13} strokeWidth={1.65} aria-hidden="true" />
              </button>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
