import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { resolveSpring, SPRING_SNAPPY } from "./springs.js";

export type ContextMenuActionItem = {
  readonly type?: "item";
  readonly id: string;
  readonly label: string;
  readonly icon?: ReactNode;
  readonly shortcut?: string;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
  readonly checked?: boolean;
  readonly onSelect: () => void;
};

export type ContextMenuSeparatorItem = {
  readonly type: "separator";
  readonly id: string;
};

export type ContextMenuLabelItem = {
  readonly type: "label";
  readonly id: string;
  readonly label: string;
};

export type ContextMenuItem =
  | ContextMenuActionItem
  | ContextMenuSeparatorItem
  | ContextMenuLabelItem;

export interface ContextMenuPosition {
  readonly x: number;
  readonly y: number;
}

export interface ContextMenuProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly items: readonly ContextMenuItem[];
  readonly trigger?: ReactNode;
  readonly position?: ContextMenuPosition | null;
  readonly align?: "start" | "end";
  readonly side?: "top" | "bottom";
  readonly sideOffset?: number;
  readonly ariaLabel?: string;
  readonly className?: string;
}

function isSelectableMenuItem(
  item: ContextMenuItem | undefined,
): item is ContextMenuActionItem {
  if (!item) return false;
  if (item.type === "separator" || item.type === "label") return false;
  return !item.disabled;
}

/**
 * Pure keyboard navigation helper for ContextMenu — skips separators, labels,
 * and disabled entries cleanly.
 */
export function getNextMenuIndex(
  items: readonly ContextMenuItem[],
  currentIndex: number,
  direction: "next" | "prev" | "first" | "last",
): number {
  const selectableIndices: number[] = [];
  for (let i = 0; i < items.length; i += 1) {
    if (isSelectableMenuItem(items[i])) {
      selectableIndices.push(i);
    }
  }
  if (selectableIndices.length === 0) return -1;

  if (direction === "first") {
    return selectableIndices[0] ?? -1;
  }
  if (direction === "last") {
    return selectableIndices[selectableIndices.length - 1] ?? -1;
  }

  const pos = selectableIndices.indexOf(currentIndex);
  if (pos === -1) {
    return direction === "next"
      ? (selectableIndices[0] ?? -1)
      : (selectableIndices[selectableIndices.length - 1] ?? -1);
  }

  const delta = direction === "next" ? 1 : -1;
  const nextPos =
    (pos + delta + selectableIndices.length) % selectableIndices.length;
  return selectableIndices[nextPos] ?? -1;
}

export function ContextMenu({
  open,
  onOpenChange,
  items,
  trigger,
  position = null,
  align = "start",
  side = "bottom",
  sideOffset = 6,
  ariaLabel = "Context menu",
  className,
}: ContextMenuProps) {
  const reducedMotion = useReducedMotion();
  const transition = resolveSpring(SPRING_SNAPPY, reducedMotion);
  const highlightLayoutId = useId();

  const anchorRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  useEffect(() => {
    if (!open) {
      setActiveIndex(-1);
      return;
    }

    setActiveIndex(getNextMenuIndex(items, -1, "first"));
    // Focus menu container so arrow keys work immediately
    requestAnimationFrame(() => {
      menuRef.current?.focus();
    });
  }, [open, items]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const inMenu = menuRef.current?.contains(target) ?? false;
      const inAnchor = anchorRef.current?.contains(target) ?? false;
      if (!inMenu && !inAnchor) {
        onOpenChange(false);
      }
    };

    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [open, onOpenChange]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => getNextMenuIndex(items, prev, "next"));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => getNextMenuIndex(items, prev, "prev"));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(getNextMenuIndex(items, -1, "first"));
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(getNextMenuIndex(items, -1, "last"));
    } else if (event.key === "Enter" || event.key === " ") {
      const item = items[activeIndex];
      if (isSelectableMenuItem(item)) {
        event.preventDefault();
        onOpenChange(false);
        item.onSelect();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange(false);
    }
  };

  const isPositioned = position !== null;
  const enterY = side === "top" ? 4 : -4;

  const menuStyle = isPositioned
    ? { left: `${position.x}px`, top: `${position.y}px` }
    : side === "top"
      ? {
          bottom: "100%",
          marginBottom: `${sideOffset}px`,
          ...(align === "end" ? { right: 0 } : { left: 0 }),
        }
      : {
          top: "100%",
          marginTop: `${sideOffset}px`,
          ...(align === "end" ? { right: 0 } : { left: 0 }),
        };

  const menuNode = (
    <AnimatePresence>
      {open ? (
        <motion.div
          ref={menuRef}
          role="menu"
          aria-label={ariaLabel}
          tabIndex={-1}
          className={[
            "pi-context-menu",
            isPositioned
              ? "pi-context-menu--floating"
              : "pi-context-menu--anchored",
            className ?? "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={menuStyle}
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.96, y: enterY }
          }
          animate={
            reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.96, y: enterY }
          }
          transition={transition}
          onKeyDown={handleKeyDown}
        >
          {items.map((item, index) => {
            if (item.type === "separator") {
              return (
                <div
                  key={item.id}
                  role="separator"
                  className="pi-context-menu__separator"
                />
              );
            }

            if (item.type === "label") {
              return (
                <div key={item.id} className="pi-context-menu__label">
                  {item.label}
                </div>
              );
            }

            const isActive = index === activeIndex && !item.disabled;

            return (
              <button
                key={item.id}
                type="button"
                role={item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
                aria-checked={item.checked}
                disabled={item.disabled}
                className={[
                  "pi-context-menu__item",
                  item.destructive ? "pi-context-menu__item--destructive" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onMouseEnter={() => {
                  if (!item.disabled) {
                    setActiveIndex(index);
                  }
                }}
                onClick={() => {
                  if (!item.disabled) {
                    onOpenChange(false);
                    item.onSelect();
                  }
                }}
              >
                {isActive ? (
                  <motion.span
                    layoutId={`menu-hl-${highlightLayoutId}`}
                    className="pi-context-menu__highlight"
                    transition={transition}
                  />
                ) : null}
                <span className="pi-context-menu__item-content">
                  <span className="pi-context-menu__icon" aria-hidden="true">
                    {item.checked !== undefined ? (
                      item.checked ? (
                        <Check size={13} strokeWidth={2} />
                      ) : null
                    ) : (
                      item.icon ?? null
                    )}
                  </span>
                  <span className="pi-context-menu__text">{item.label}</span>
                  {item.shortcut ? (
                    <span className="pi-context-menu__shortcut">
                      {item.shortcut}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  if (isPositioned && !trigger) {
    return menuNode;
  }

  return (
    <div ref={anchorRef} className="pi-popover-anchor">
      {trigger}
      {menuNode}
    </div>
  );
}
