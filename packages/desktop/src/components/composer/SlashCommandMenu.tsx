import type { RpcSlashCommand } from "@pi-desktop/shared";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SNAPPY } from "../primitives/index.js";

export interface SlashCommandMenuProps {
  readonly commands: readonly RpcSlashCommand[];
  readonly selectedIndex: number;
  readonly onSelect: (command: RpcSlashCommand) => void;
  readonly onHoverIndex: (index: number) => void;
}

export function SlashCommandMenu({
  commands,
  selectedIndex,
  onSelect,
  onHoverIndex,
}: SlashCommandMenuProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);

  return (
    <AnimatePresence>
      {commands.length > 0 ? (
        <motion.div
          key="slash-command-menu"
          className="pi-composer-floating-menu pi-slash-menu"
          role="listbox"
          aria-label="Pi slash commands"
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 6, scale: 0.98 }
          }
          animate={
            reducedMotion
              ? { opacity: 1 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 6, scale: 0.98 }
          }
          transition={transition}
        >
          <div className="pi-composer-menu-head">
            <span className="pi-label-caps">Commands &amp; Skills</span>
            <span className="pi-composer-menu-hint pi-mono">↑↓ · ⏎ / Tab</span>
          </div>
          <div className="pi-composer-menu-list scrollbar-sleek">
            {commands.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={`${cmd.source}:${cmd.name}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="pi-slash-item"
                  data-selected={isSelected}
                  onMouseEnter={() => onHoverIndex(idx)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onSelect(cmd);
                  }}
                >
                  {isSelected ? (
                    <motion.span
                      layoutId="slash-menu-highlight"
                      className="pi-composer-menu-highlight"
                      transition={transition}
                    />
                  ) : null}
                  <div className="pi-slash-item__content">
                    <div className="pi-slash-item-top">
                      <span className="pi-slash-name pi-mono">/{cmd.name}</span>
                      <span className="pi-slash-source pi-mono">{cmd.source}</span>
                    </div>
                    {cmd.description ? (
                      <span className="pi-slash-desc">{cmd.description}</span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
