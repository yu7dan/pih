import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type {
  RpcExtensionUIDialogRequest,
  RpcExtensionUIResponse,
} from "@pi-desktop/shared";
import {
  resolveSpring,
  SPRING_SNAPPY,
  TACTILE_TAP,
} from "../primitives/index.js";
import {
  DialogHeader,
  renderHighlightedText,
  useDialogTimeout,
} from "./dialog-helpers.js";
import { filterAndRankItems } from "./fuzzy.js";

export function SelectDialog({
  request,
  pendingCount,
  onRespond,
}: {
  readonly request: Extract<RpcExtensionUIDialogRequest, { method: "select" }>;
  readonly pendingCount?: number;
  readonly onRespond: (response: RpcExtensionUIResponse) => void;
}) {
  const reducedMotion = useReducedMotion();
  const snappySpring = resolveSpring(SPRING_SNAPPY, reducedMotion);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const ranked = useMemo(
    () =>
      filterAndRankItems(request.options, query, {
        getTitle: (opt) => opt,
      }),
    [query, request.options],
  );

  useEffect(() => {
    setQuery("");
    setActiveIndex(0);
    inputRef.current?.focus();
  }, [request.id]);

  useEffect(() => {
    if (activeIndex >= ranked.length) {
      setActiveIndex(Math.max(0, ranked.length - 1));
    }
  }, [activeIndex, ranked.length]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const cancel = useCallback(() => {
    onRespond({ type: "extension_ui_response", id: request.id, cancelled: true });
  }, [onRespond, request.id]);

  const selectValue = useCallback(
    (value: string) => {
      onRespond({ type: "extension_ui_response", id: request.id, value });
    },
    [onRespond, request.id],
  );

  const { remainingMs, progress } = useDialogTimeout(request.id, request.timeout, cancel);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (ranked.length > 0) setActiveIndex((prev) => (prev + 1) % ranked.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (ranked.length > 0) setActiveIndex((prev) => (prev - 1 + ranked.length) % ranked.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const target = ranked[activeIndex];
      if (target) selectValue(target.item);
      return;
    }
    if (
      query.length === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      /^[1-9]$/.test(event.key)
    ) {
      const target = ranked[Number(event.key) - 1];
      if (target) {
        event.preventDefault();
        selectValue(target.item);
      }
    }
  };

  return (
    <div className="pi-ext-modal" onKeyDown={handleKeyDown}>
      {progress !== null ? (
        <div className="pi-ext-timeout-track" aria-hidden="true">
          <div className="pi-ext-timeout-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
      ) : null}

      <DialogHeader
        label="Extension · Select"
        pendingCount={pendingCount}
        remainingMs={remainingMs}
        onCancel={cancel}
        cancelLabel="Cancel selection"
      />

      <h2 className="pi-ext-title">{request.title}</h2>

      <div className="pi-ext-search-row">
        <Search size={13} strokeWidth={1.6} className="pi-ext-search-icon" />
        <input
          ref={inputRef}
          type="text"
          className="pi-ext-search-input"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          placeholder="Filter options…"
          aria-label="Filter options"
        />
        {query ? (
          <button
            type="button"
            className="pi-ext-clear-btn pi-interactive"
            onClick={() => {
              setQuery("");
              setActiveIndex(0);
              inputRef.current?.focus();
            }}
            aria-label="Clear filter"
          >
            <X size={11} strokeWidth={1.6} />
          </button>
        ) : null}
      </div>

      <div
        ref={listRef}
        className="pi-ext-option-list scrollbar-sleek"
        role="listbox"
        aria-label={request.title}
      >
        {ranked.length === 0 ? (
          <div className="pi-ext-empty">No options matching “{query}”.</div>
        ) : (
          ranked.map((entry, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={`${entry.item}-${idx}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-selected={isSelected ? "true" : "false"}
                className="pi-ext-option"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => selectValue(entry.item)}
              >
                {isSelected ? (
                  <motion.span
                    layoutId="ext-select-active-row"
                    className="pi-palette-active-bg"
                    transition={snappySpring}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="pi-ext-option-inner">
                  <span className="pi-ext-option-label">
                    {renderHighlightedText(entry.item, entry.titleIndices)}
                  </span>
                  {query.length === 0 && idx < 9 ? (
                    <kbd className="pi-kbd pi-tabular">{idx + 1}</kbd>
                  ) : null}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="pi-ext-footer">
        <div className="pi-ext-hints">
          <span>
            <kbd className="pi-kbd">↑↓</kbd> Navigate
          </span>
          <span>
            <kbd className="pi-kbd">⏎</kbd> Select
          </span>
        </div>
        <motion.button
          type="button"
          className="pi-overlay-btn-ghost"
          whileTap={reducedMotion ? undefined : TACTILE_TAP}
          onClick={cancel}
        >
          Cancel
        </motion.button>
      </div>
    </div>
  );
}
