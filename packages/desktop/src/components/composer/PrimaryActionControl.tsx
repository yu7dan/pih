import { ArrowUp, CornerDownLeft, Square } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  OdometerNumber,
  resolveSpring,
  SPRING_SNAPPY,
  TACTILE_TAP,
} from "../primitives/index.js";

export type PrimaryActionMode =
  | "idle-empty"
  | "idle-ready"
  | "shell-ready"
  | "streaming-stop"
  | "streaming-steer";

export interface PrimaryActionControlProps {
  readonly mode: PrimaryActionMode;
  readonly totalQueued: number;
  readonly isConnected: boolean;
  readonly onSendOrSteer: () => void;
  readonly onQueueFollowUp: () => void;
  readonly onAbort: () => void;
}

export function PrimaryActionControl({
  mode,
  totalQueued,
  isConnected,
  onSendOrSteer,
  onQueueFollowUp,
  onAbort,
}: PrimaryActionControlProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const isDisabled = mode === "idle-empty" || !isConnected;

  const title =
    mode === "streaming-stop"
      ? "Stop active run (Esc / ⌘.)"
      : mode === "shell-ready"
        ? "Run shell command (⏎)"
        : "Send message (⏎)";

  const ariaLabel =
    mode === "streaming-stop"
      ? "Stop active run"
      : mode === "shell-ready"
        ? "Run shell command"
        : "Send message";

  return (
    <div className="pi-composer-footer-right">
      {totalQueued > 0 ? (
        <span className="pi-composer-queued-pill pi-mono">
          <OdometerNumber value={totalQueued} />
          <span>queued</span>
        </span>
      ) : null}

      <AnimatePresence mode="popLayout" initial={false}>
        {mode === "streaming-steer" ? (
          <motion.div
            key="streaming-steer-group"
            className="pi-composer-stream-actions"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            transition={transition}
          >
            <motion.button
              type="button"
              className="pi-composer-queue-btn"
              whileTap={reducedMotion ? undefined : TACTILE_TAP}
              transition={transition}
              disabled={!isConnected}
              onClick={onQueueFollowUp}
              title="Queue follow-up for after this turn (⇧⏎ / ⌥⏎)"
            >
              <span>Queue</span>
            </motion.button>

            <motion.button
              type="button"
              className="pi-composer-primary-btn"
              data-mode="steer"
              whileTap={reducedMotion ? undefined : TACTILE_TAP}
              transition={transition}
              disabled={!isConnected}
              onClick={onSendOrSteer}
              title="Steer active run now (⏎)"
            >
              <span>Steer</span>
              <ArrowUp size={13} strokeWidth={1.85} aria-hidden="true" />
            </motion.button>
          </motion.div>
        ) : (
          <motion.button
            key="primary-morph-btn"
            type="button"
            layout={reducedMotion ? false : "size"}
            className="pi-composer-primary-btn"
            data-mode={mode}
            disabled={isDisabled}
            whileTap={isDisabled || reducedMotion ? undefined : TACTILE_TAP}
            transition={transition}
            onClick={() => {
              if (mode === "streaming-stop") {
                onAbort();
              } else if (mode === "idle-ready" || mode === "shell-ready") {
                onSendOrSteer();
              }
            }}
            title={title}
            aria-label={ariaLabel}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {mode === "streaming-stop" ? (
                <motion.span
                  key="stop"
                  className="pi-composer-primary-btn__inner"
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                  animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                  transition={transition}
                >
                  <Square size={11} strokeWidth={2} fill="currentColor" aria-hidden="true" />
                </motion.span>
              ) : mode === "shell-ready" ? (
                <motion.span
                  key="shell"
                  className="pi-composer-primary-btn__inner"
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={transition}
                >
                  <span>Run</span>
                  <CornerDownLeft size={12} strokeWidth={1.85} aria-hidden="true" />
                </motion.span>
              ) : (
                <motion.span
                  key="send"
                  className="pi-composer-primary-btn__inner"
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                  animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                  transition={transition}
                >
                  <ArrowUp size={14} strokeWidth={2} aria-hidden="true" />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
