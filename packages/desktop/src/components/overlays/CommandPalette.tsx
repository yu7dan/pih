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
  CheckIcon,
  CloseIcon,
  CommandIcon,
  FolderIcon,
  GitBranchIcon,
  PlusIcon,
  SearchIcon,
  SidebarIcon,
  SlidersIcon,
  SparkIcon,
  StopIcon,
  SunIcon,
  TerminalIcon,
} from "../stage/icons.js";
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

  for (let i = 0; i < text.length; i++) {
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

function PaletteIcon({ name }: { name?: CommandPaletteIconName }) {
  switch (name) {
    case "session":
      return <GitBranchIcon size={13} />;
    case "model":
      return <SparkIcon size={13} />;
    case "thinking":
      return <SlidersIcon size={13} />;
    case "command":
      return <TerminalIcon size={13} />;
    case "theme":
      return <SunIcon size={13} />;
    case "folder":
      return <FolderIcon size={13} />;
    case "sidebar":
      return <SidebarIcon size={13} />;
    case "stop":
      return <StopIcon size={12} />;
    case "plus":
      return <PlusIcon size={13} />;
    case "action":
    default:
      return <CommandIcon size={13} />;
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
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Reset search & capture focus whenever opened
  useEffect(() => {
    if (!isOpen) return;
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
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

  // When query is empty, group cleanly by canonical group order; when searching,
  // group preserving the highest-ranked section first so top matches surface immediately.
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

  // Keep selectedIndex within bounds
  useEffect(() => {
    if (selectedIndex >= flatEntries.length) {
      setSelectedIndex(Math.max(0, flatEntries.length - 1));
    }
  }, [flatEntries.length, selectedIndex]);

  // Keep highlighted row smoothly visible during keyboard navigation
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
      if (target) {
        invokeItem(target.item);
      }
      return;
    }

    // Focus trap within the command palette
    if (event.key === "Tab" && dialogRef.current) {
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'input:not([disabled]), button:not([disabled])',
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

  if (!isOpen) return null;

  return (
    <div
      className="pi-overlay-backdrop pi-palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="pi-palette pi-anim-popover"
        onKeyDown={handleKeyDown}
      >
        {/* Instant Search Input */}
        <div className="pi-palette-search">
          <SearchIcon size={15} className="pi-palette-search-icon" />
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
              <CloseIcon size={12} />
            </button>
          ) : (
            <kbd className="pi-kbd">⎋</kbd>
          )}
        </div>

        {/* Grouped Results */}
        <div
          ref={listRef}
          id="pi-command-palette-list"
          className="pi-palette-list"
          role="listbox"
          aria-label="Command results"
        >
          {sections.length === 0 ? (
            <div className="pi-palette-empty">{emptyMessage}</div>
          ) : (
            sections.map((section) => (
              <div key={section.group} className="pi-palette-group" role="group" aria-label={section.label}>
                <div className="pi-palette-group-header">
                  <span className="pi-label-caps">{section.label}</span>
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
                      className="pi-palette-item pi-interactive"
                      onMouseEnter={() => setSelectedIndex(flatIndex)}
                      onClick={() => invokeItem(item)}
                    >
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
                            className="pi-micro-badge"
                            data-tone={item.badgeTone ?? "neutral"}
                          >
                            {item.badge}
                          </span>
                        ) : null}

                        {item.active ? (
                          <span className="pi-palette-active-check" aria-label="Active">
                            <CheckIcon size={12} />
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
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Telemetry & Keyboard Legend */}
        <div className="pi-palette-footer">
          <div className="pi-ext-hints">
            <span><kbd className="pi-kbd">↑↓</kbd> Navigate</span>
            <span><kbd className="pi-kbd">⏎</kbd> Execute</span>
            <span><kbd className="pi-kbd">⎋</kbd> Close</span>
          </div>
          <div className="pi-palette-footer-meta pi-tabular">
            {contextLabel ? <span className="pi-palette-context">{contextLabel}</span> : null}
            <span>
              {flatEntries.length} {flatEntries.length === 1 ? "item" : "items"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
