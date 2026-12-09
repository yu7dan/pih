import "../../styles/overlays.css";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check,
  Command,
  Folder,
  GitBranch,
  PanelLeft,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Terminal,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { OdometerNumber, resolveSpring, SPRING_SNAPPY } from "../primitives/index.js";
import { filterAndRankItems, type RankedFuzzyItem } from "./fuzzy.js";
import type {
  CommandPaletteGroupId,
  CommandPaletteIconName,
  CommandPaletteItem,
  CommandPaletteProps,
} from "./types.js";

const GROUP_ORDER: readonly CommandPaletteGroupId[] = [
  "sessions",
  "model",
  "thinking",
  "commands",
  "actions",
];

const DEFAULT_GROUP_LABELS: Record<CommandPaletteGroupId, string> = {
  sessions: "Sessions",
  model: "Switch Model",
  thinking: "Thinking Level",
  commands: "Pi Slash Commands",
  actions: "Desktop Actions",
};

function renderHighlighted(text: string, indices: number[]) {
  if (indices.length === 0) return text;
  const set = new Set(indices);
  const runs: Array<{ text: string; hit: boolean }> = [];

  for (let i = 0; i < text.length; i += 1) {
    const hit = set.has(i);
    const prev = runs[runs.length - 1];
    if (prev && prev.hit === hit) {
      prev.text += text[i]!;
    } else {
      runs.push({ text: text[i]!, hit });
    }
  }

  return runs.map((run, idx) =>
    run.hit ? (
      <mark key={idx} className="pi-match-mark">
        {run.text}
      </mark>
    ) : (
      <Fragment key={idx}>{run.text}</Fragment>
    ),
  );
}

function PaletteIcon({ name }: { readonly name?: CommandPaletteIconName }) {
  switch (name) {
    case "session":
      return <GitBranch size={14} strokeWidth={1.6} />;
    case "model":
      return <Sparkles size={14} strokeWidth={1.6} />;
    case "thinking":
      return <SlidersHorizontal size={14} strokeWidth={1.6} />;
    case "command":
      return <Terminal size={14} strokeWidth={1.6} />;
    case "theme":
      return <Sun size={14} strokeWidth={1.6} />;
    case "folder":
      return <Folder size={14} strokeWidth={1.6} />;
    case "sidebar":
      return <PanelLeft size={14} strokeWidth={1.6} />;
    case "stop":
      return <Square size={11} strokeWidth={1.7} fill="currentColor" />;
    case "plus":
      return <Plus size={14} strokeWidth={1.6} />;
    case "action":
    default:
      return <Command size={14} strokeWidth={1.6} />;
  }
}

interface PaletteSection {
  group: CommandPaletteGroupId;
  label: string;
  entries: Array<RankedFuzzyItem<CommandPaletteItem> & { flatIndex: number }>;
}

export function CommandPalette({
  isOpen,
  onClose,
  items,
  placeholder = "Search sessions, models, /commands, or actions…",
  emptyMessage = "No matching commands.",
  contextLabel,
}: CommandPaletteProps) {
  const reducedMotion = useReducedMotion();
  const snappySpring = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setSelectedIndex(0);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      prevFocused?.focus?.();
    };
  }, [isOpen]);

  const ranked = useMemo(
    () =>
      filterAndRankItems(items, query, {
        getTitle: (item) => item.title,
        getSubtitle: (item) => item.subtitle,
        getKeywords: (item) => [
          ...(item.keywords ?? []),
          item.badge ?? "",
          item.groupLabel ?? DEFAULT_GROUP_LABELS[item.group],
        ],
      }),
    [items, query],
  );

  const { sections, flatEntries } = useMemo(() => {
    const byGroup = new Map<CommandPaletteGroupId, RankedFuzzyItem<CommandPaletteItem>[]>();
    const groupOrder: CommandPaletteGroupId[] = [];

    if (query.trim().length === 0) {
      for (const g of GROUP_ORDER) {
        groupOrder.push(g);
      }
    }

    for (const entry of ranked) {
      const group = entry.item.group;
      if (!byGroup.has(group)) {
        byGroup.set(group, []);
        if (!groupOrder.includes(group)) {
          groupOrder.push(group);
        }
      }
      byGroup.get(group)!.push(entry);
    }

    const builtSections: PaletteSection[] = [];
    const builtFlat: RankedFuzzyItem<CommandPaletteItem>[] = [];

    for (const group of groupOrder) {
      const entries = byGroup.get(group);
      if (!entries || entries.length === 0) continue;
      const label = entries[0]!.item.groupLabel ?? DEFAULT_GROUP_LABELS[group];
      const withFlat = entries.map((entry) => {
        const flatIndex = builtFlat.length;
        builtFlat.push(entry);
        return { ...entry, flatIndex };
      });
      builtSections.push({ group, label, entries: withFlat });
    }

    return { sections: builtSections, flatEntries: builtFlat };
  }, [query, ranked]);

  useEffect(() => {
    if (selectedIndex >= flatEntries.length) {
      setSelectedIndex(Math.max(0, flatEntries.length - 1));
    }
  }, [flatEntries.length, selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [isOpen, selectedIndex]);

  const invokeItem = useCallback(
    (item: CommandPaletteItem) => {
      if (item.disabled) return;
      onClose();
      item.onSelect();
    },
    [onClose],
  );

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatEntries.length === 0) return;
      setSelectedIndex((prev) => (prev + 1) % flatEntries.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatEntries.length === 0) return;
      setSelectedIndex((prev) => (prev - 1 + flatEntries.length) % flatEntries.length);
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      setSelectedIndex(0);
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      if (flatEntries.length > 0) setSelectedIndex(flatEntries.length - 1);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const target = flatEntries[selectedIndex];
      if (target) invokeItem(target.item);
      return;
    }

    if (event.key === "Tab" && dialogRef.current) {
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "input:not([disabled]), button:not([disabled])",
        ),
      );
      if (focusables.length > 0) {
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="command-palette-backdrop"
          className="pi-overlay-backdrop pi-palette-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={snappySpring}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            ref={dialogRef}
            className="pi-palette"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.97, y: -6 }}
            transition={snappySpring}
            onKeyDown={handleKeyDown}
          >
            {/* Search Input */}
            <div className="pi-palette-search">
              <Search size={15} strokeWidth={1.6} className="pi-palette-search-icon" />
              <input
                ref={inputRef}
                type="text"
                className="pi-palette-input"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                placeholder={placeholder}
                aria-label="Search commands"
                aria-autocomplete="list"
                aria-controls="pi-command-palette-list"
              />
              {query ? (
                <button
                  type="button"
                  className="pi-ext-clear-btn pi-interactive"
                  onClick={() => {
                    setQuery("");
                    setSelectedIndex(0);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  <X size={12} strokeWidth={1.6} />
                </button>
              ) : (
                <kbd className="pi-kbd">⎋</kbd>
              )}
            </div>

            {/* Grouped Results */}
            <div
              ref={listRef}
              id="pi-command-palette-list"
              className="pi-palette-list scrollbar-sleek"
              role="listbox"
              aria-label="Command results"
            >
              {sections.length === 0 ? (
                <div className="pi-palette-empty">{emptyMessage}</div>
              ) : (
                sections.map((section) => (
                  <div
                    key={section.group}
                    className="pi-palette-group"
                    role="group"
                    aria-label={section.label}
                  >
                    <div className="pi-palette-group-header">
                      <span className="pi-palette-group-title">{section.label}</span>
                      <span className="pi-palette-group-count pi-tabular">
                        {section.entries.length}
                      </span>
                    </div>

                    {section.entries.map((entry) => {
                      const { item, flatIndex, titleIndices, subtitleIndices } = entry;
                      const isSelected = flatIndex === selectedIndex;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          disabled={item.disabled}
                          aria-selected={isSelected}
                          data-selected={isSelected ? "true" : "false"}
                          data-active={item.active ? "true" : "false"}
                          className="pi-palette-item"
                          onMouseEnter={() => setSelectedIndex(flatIndex)}
                          onClick={() => invokeItem(item)}
                        >
                          {isSelected ? (
                            <motion.span
                              layoutId="palette-active-row"
                              className="pi-palette-active-bg"
                              transition={snappySpring}
                              aria-hidden="true"
                            />
                          ) : null}

                          <span className="pi-palette-item-inner">
                            <span className="pi-palette-item-icon" aria-hidden="true">
                              <PaletteIcon name={item.icon} />
                            </span>

                            <span className="pi-palette-item-main">
                              <span className="pi-palette-item-title">
                                {renderHighlighted(item.title, titleIndices)}
                              </span>
                              {item.subtitle ? (
                                <span className="pi-palette-item-sub">
                                  {renderHighlighted(item.subtitle, subtitleIndices)}
                                </span>
                              ) : null}
                            </span>

                            <span className="pi-palette-item-right">
                              {item.badge ? (
                                <span
                                  className="pi-palette-badge"
                                  data-tone={item.badgeTone ?? "neutral"}
                                >
                                  {item.badge}
                                </span>
                              ) : null}

                              {item.active ? (
                                <span className="pi-palette-active-check" aria-label="Active">
                                  <Check size={13} strokeWidth={1.8} />
                                </span>
                              ) : null}

                              {item.shortcut && item.shortcut.length > 0 ? (
                                <span className="pi-palette-shortcut">
                                  {item.shortcut.map((key, kIdx) => (
                                    <kbd key={kIdx} className="pi-kbd">
                                      {key}
                                    </kbd>
                                  ))}
                                </span>
                              ) : null}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="pi-palette-footer">
              <div className="pi-ext-hints">
                <span>
                  <kbd className="pi-kbd">↑↓</kbd> Navigate
                </span>
                <span>
                  <kbd className="pi-kbd">⏎</kbd> Execute
                </span>
                <span>
                  <kbd className="pi-kbd">⎋</kbd> Close
                </span>
              </div>
              <div className="pi-palette-footer-meta pi-tabular">
                {contextLabel ? (
                  <span className="pi-palette-context">{contextLabel}</span>
                ) : null}
                <OdometerNumber
                  value={flatEntries.length}
                  suffix={flatEntries.length === 1 ? " item" : " items"}
                />
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
