import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_GENTLE } from "./springs.js";

export interface SpringCollapseProps {
  readonly open: boolean;
  readonly blur?: boolean;
  readonly children: ReactNode;
  readonly className?: string;
  readonly contentClassName?: string;
  readonly id?: string;
}

export function SpringCollapse({
  open,
  blur = true,
  children,
  className,
  contentClassName,
  id,
}: SpringCollapseProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_GENTLE, reducedMotion);
  const [allowOverflow, setAllowOverflow] = useState(open);

  const shouldBlur = blur && !reducedMotion;

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          key="spring-collapse"
          id={id}
          className={["pi-spring-collapse", className ?? ""]
            .filter(Boolean)
            .join(" ")}
          style={{ overflow: allowOverflow ? "visible" : "hidden" }}
          initial={{
            height: 0,
            opacity: 0,
            ...(shouldBlur ? { filter: "blur(2px)" } : {}),
          }}
          animate={{
            height: "auto",
            opacity: 1,
            ...(shouldBlur ? { filter: "blur(0px)" } : {}),
          }}
          exit={{
            height: 0,
            opacity: 0,
            ...(shouldBlur ? { filter: "blur(2px)" } : {}),
          }}
          transition={transition}
          onAnimationStart={() => {
            setAllowOverflow(false);
          }}
          onAnimationComplete={() => {
            if (open) {
              setAllowOverflow(true);
            }
          }}
        >
          <div
            className={["pi-spring-collapse__content", contentClassName ?? ""]
              .filter(Boolean)
              .join(" ")}
          >
            {children}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
