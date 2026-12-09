import "../../styles/overlays.css";
import { memo, useEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, Info, RotateCcw, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  resolveSpring,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TACTILE_TAP,
} from "../primitives/index.js";
import {
  ConfirmDialog,
  EditorDialog,
  InputDialog,
  SelectDialog,
} from "./ExtensionDialogs.js";
import type {
  ExtensionToastItem,
  ExtensionUIHostProps,
  ToastStackProps,
} from "./types.js";

function useFocusTrap(
  containerRef: React.RefObject<HTMLElement | null>,
  active: boolean,
) {
  useEffect(() => {
    if (!active) return;
    const prevFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const root = containerRef.current;
      if (!root) return;

      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) return;

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const activeEl = document.activeElement;

      if (event.shiftKey) {
        if (activeEl === first || !root.contains(activeEl)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (activeEl === last || !root.contains(activeEl)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      prevFocused?.focus?.();
    };
  }, [active, containerRef]);
}

// ============================================================================
// Tactile Toast Stack with First-Class Undo Action Support
// ============================================================================

interface ToastItemViewProps {
  readonly toast: ExtensionToastItem;
  readonly onDismiss: (id: string) => void;
}

const ToastItemView = memo(function ToastItemView({
  toast,
  onDismiss,
}: ToastItemViewProps) {
  const reducedMotion = useReducedMotion();
  const smoothSpring = resolveSpring(SPRING_SMOOTH, reducedMotion);

  const [paused, setPaused] = useState(false);
  const duration =
    toast.durationMs ?? (toast.notifyType === "info" ? 4200 : 6200);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (paused || duration <= 0) return;
    startedAtRef.current = Date.now();
    const id = window.setTimeout(() => {
      onDismiss(toast.id);
    }, remainingRef.current);

    return () => {
      window.clearTimeout(id);
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(250, remainingRef.current - elapsed);
    };
  }, [duration, onDismiss, paused, toast.id]);

  const isUndo = toast.action?.label.toLowerCase() === "undo";

  return (
    <motion.div
      layout={!reducedMotion}
      className="pi-toast"
      data-tone={toast.notifyType}
      role={toast.notifyType === "error" ? "alert" : "status"}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 18, scale: 0.96 }}
      transition={smoothSpring}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="pi-toast-icon" aria-hidden="true">
        {toast.notifyType === "error" ? (
          <AlertCircle size={14} strokeWidth={1.75} />
        ) : toast.notifyType === "warning" ? (
          <AlertTriangle size={14} strokeWidth={1.75} />
        ) : (
          <Info size={14} strokeWidth={1.75} />
        )}
      </span>

      <span className="pi-toast-message">{toast.message}</span>

      {toast.action ? (
        <motion.button
          type="button"
          className="pi-toast-action"
          whileTap={reducedMotion ? undefined : TACTILE_TAP}
          onClick={() => {
            void toast.action?.onClick();
            onDismiss(toast.id);
          }}
        >
          {isUndo ? <RotateCcw size={11} strokeWidth={1.8} /> : null}
          <span>{toast.action.label}</span>
        </motion.button>
      ) : null}

      <button
        type="button"
        className="pi-toast-close pi-interactive"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        <X size={12} strokeWidth={1.6} />
      </button>
    </motion.div>
  );
});

export function ToastStack({ toasts, onDismiss, className }: ToastStackProps) {
  return (
    <div
      className={`pi-toast-stack${className ? ` ${className}` : ""}`}
      aria-live="polite"
      aria-relevant="additions removals"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {toasts.map((toast) => (
          <ToastItemView key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// Main ExtensionUIHost Export
// ============================================================================

export function ExtensionUIHost({
  activeRequest,
  pendingCount,
  onRespond,
  toasts,
  onDismissToast,
}: ExtensionUIHostProps) {
  const reducedMotion = useReducedMotion();
  const snappySpring = resolveSpring(SPRING_SNAPPY, reducedMotion);
  const dialogContainerRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogContainerRef, activeRequest !== null);

  return (
    <>
      <AnimatePresence>
        {activeRequest ? (
          <motion.div
            key={activeRequest.id}
            className="pi-overlay-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={activeRequest.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={snappySpring}
          >
            <motion.div
              ref={dialogContainerRef}
              className="pi-overlay-center"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, scale: 0.97, y: 4 }}
              transition={snappySpring}
            >
              {activeRequest.method === "select" ? (
                <SelectDialog
                  request={activeRequest}
                  pendingCount={pendingCount}
                  onRespond={onRespond}
                />
              ) : activeRequest.method === "confirm" ? (
                <ConfirmDialog
                  request={activeRequest}
                  pendingCount={pendingCount}
                  onRespond={onRespond}
                />
              ) : activeRequest.method === "input" ? (
                <InputDialog
                  request={activeRequest}
                  pendingCount={pendingCount}
                  onRespond={onRespond}
                />
              ) : (
                <EditorDialog
                  request={activeRequest}
                  pendingCount={pendingCount}
                  onRespond={onRespond}
                />
              )}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ToastStack toasts={toasts} onDismiss={onDismissToast} />
    </>
  );
}
