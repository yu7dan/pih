import "../../styles/overlays.css";
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  RpcExtensionUIDialogRequest,
  RpcExtensionUIResponse,
} from "@pi-desktop/shared";
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon, SearchIcon } from "../stage/icons.js";
import { filterAndRankItems } from "./fuzzy.js";
import type {
  ExtensionToastItem,
  ExtensionUIHostProps,
  ToastStackProps,
} from "./types.js";

// ============================================================================
// Highlighted Match Helper
// ============================================================================

function renderHighlightedText(text: string, indices: number[]) {
  if (indices.length === 0) return text;
  const set = new Set(indices);
  const parts: Array<{ value: string; hit: boolean }> = [];

  for (let i = 0; i < text.length; i++) {
    const hit = set.has(i);
    const prev = parts[parts.length - 1];
    if (prev && prev.hit === hit) {
      prev.value += text[i]!;
    } else {
      parts.push({ value: text[i]!, hit });
    }
  }

  return parts.map((part, idx) =>
    part.hit ? (
      <mark key={idx} className="pi-match-mark">
        {part.value}
      </mark>
    ) : (
      <Fragment key={idx}>{part.value}</Fragment>
    ),
  );
}

// ============================================================================
// Focus Trap Utility Hook
// ============================================================================

function useFocusTrap(containerRef: React.RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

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
// Timeout Countdown Hook (Pi 1.7.0 `timeout?: number` in ms)
// ============================================================================

function useDialogTimeout(
  requestId: string | null,
  timeoutMs: number | undefined,
  onExpire: () => void,
) {
  const [remainingMs, setRemainingMs] = useState<number | null>(
    timeoutMs && timeoutMs > 0 ? timeoutMs : null,
  );
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;

  useEffect(() => {
    if (!requestId || !timeoutMs || timeoutMs <= 0) {
      setRemainingMs(null);
      return;
    }

    const deadline = Date.now() + timeoutMs;
    setRemainingMs(timeoutMs);

    const timer = window.setInterval(() => {
      const left = deadline - Date.now();
      if (left <= 0) {
        setRemainingMs(0);
        window.clearInterval(timer);
        expireRef.current();
      } else {
        setRemainingMs(left);
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [requestId, timeoutMs]);

  const progress =
    timeoutMs && timeoutMs > 0 && remainingMs !== null
      ? Math.max(0, Math.min(1, remainingMs / timeoutMs))
      : null;

  return { remainingMs, progress };
}

// ============================================================================
// Non-Blocking Toast Stack (`notify`)
// ============================================================================

interface ToastItemViewProps {
  toast: ExtensionToastItem;
  onDismiss: (id: string) => void;
}

const ToastItemView = memo(function ToastItemView({ toast, onDismiss }: ToastItemViewProps) {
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

  return (
    <div
      className="pi-toast pi-anim-toast"
      data-tone={toast.notifyType}
      role={toast.notifyType === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="pi-toast-icon" aria-hidden="true">
        {toast.notifyType === "info" ? <InfoIcon size={14} /> : <AlertIcon size={14} />}
      </span>
      <span className="pi-toast-message">{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className="pi-overlay-btn pi-interactive"
          onClick={() => {
            void toast.action?.onClick();
            onDismiss(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        className="pi-toast-close pi-interactive"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        <CloseIcon size={12} />
      </button>
    </div>
  );
});

export function ToastStack({ toasts, onDismiss, className }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className={`pi-toast-stack${className ? ` ${className}` : ""}`}
      aria-live="polite"
      aria-relevant="additions removals"
    >
      {toasts.map((toast) => (
        <ToastItemView key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

// ============================================================================
// Dialog Implementations (select, confirm, input, editor)
// ============================================================================

interface SelectDialogProps {
  request: Extract<RpcExtensionUIDialogRequest, { method: "select" }>;
  pendingCount?: number;
  onRespond: (response: RpcExtensionUIResponse) => void;
}

function SelectDialog({ request, pendingCount, onRespond }: SelectDialogProps) {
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
    // Quick numeric selection (`1`–`9`) when search input is empty
    if (
      query.length === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      /^[1-9]$/.test(event.key)
    ) {
      const numericIdx = Number(event.key) - 1;
      const target = ranked[numericIdx];
      if (target) {
        event.preventDefault();
        selectValue(target.item);
      }
    }
  };

  return (
    <div className="pi-ext-modal pi-anim-extension" onKeyDown={handleKeyDown}>
      {progress !== null ? (
        <div className="pi-ext-timeout-track" aria-hidden="true">
          <div
            className="pi-ext-timeout-fill"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      ) : null}

      <div className="pi-ext-header">
        <div className="pi-ext-header-left">
          <span className="pi-micro-badge" data-tone="queue">
            EXTENSION · SELECT
          </span>
          {pendingCount && pendingCount > 1 ? (
            <span className="pi-ext-queue-count pi-tabular">
              +{pendingCount - 1} waiting
            </span>
          ) : null}
        </div>
        <div className="pi-ext-header-right">
          {remainingMs !== null ? (
            <span className="pi-ext-countdown pi-tabular">
              {Math.ceil(remainingMs / 1000)}s
            </span>
          ) : null}
          <button
            type="button"
            className="pi-ext-close pi-interactive"
            onClick={cancel}
            aria-label="Cancel selection"
          >
            <CloseIcon size={13} />
          </button>
        </div>
      </div>

      <h2 className="pi-ext-title">{request.title}</h2>

      <div className="pi-ext-search-row">
        <SearchIcon size={13} className="pi-ext-search-icon" />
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
            <CloseIcon size={11} />
          </button>
        ) : null}
      </div>

      <div ref={listRef} className="pi-ext-option-list" role="listbox" aria-label={request.title}>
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
                className="pi-ext-option pi-interactive"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => selectValue(entry.item)}
              >
                <span className="pi-ext-option-label">
                  {renderHighlightedText(entry.item, entry.titleIndices)}
                </span>
                {query.length === 0 && idx < 9 ? (
                  <kbd className="pi-kbd pi-tabular">{idx + 1}</kbd>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      <div className="pi-ext-footer">
        <div className="pi-ext-hints">
          <span><kbd className="pi-kbd">↑↓</kbd> Navigate</span>
          <span><kbd className="pi-kbd">⏎</kbd> Select</span>
          <span><kbd className="pi-kbd">⎋</kbd> Cancel</span>
        </div>
        <button type="button" className="pi-overlay-btn pi-interactive" onClick={cancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  request: Extract<RpcExtensionUIDialogRequest, { method: "confirm" }>;
  pendingCount?: number;
  onRespond: (response: RpcExtensionUIResponse) => void;
}

function ConfirmDialog({ request, pendingCount, onRespond }: ConfirmDialogProps) {
  const approveRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    approveRef.current?.focus();
  }, [request.id]);

  const cancel = useCallback(() => {
    onRespond({ type: "extension_ui_response", id: request.id, confirmed: false });
  }, [onRespond, request.id]);

  const approve = useCallback(() => {
    onRespond({ type: "extension_ui_response", id: request.id, confirmed: true });
  }, [onRespond, request.id]);

  const { remainingMs, progress } = useDialogTimeout(request.id, request.timeout, () => {
    onRespond({ type: "extension_ui_response", id: request.id, cancelled: true });
  });

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      approve();
    }
  };

  return (
    <div className="pi-ext-modal pi-ext-modal-confirm pi-anim-extension" onKeyDown={handleKeyDown}>
      {progress !== null ? (
        <div className="pi-ext-timeout-track" aria-hidden="true">
          <div
            className="pi-ext-timeout-fill"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      ) : null}

      <div className="pi-ext-header">
        <div className="pi-ext-header-left">
          <span className="pi-micro-badge" data-tone="queue">
            EXTENSION · CONFIRM
          </span>
          {pendingCount && pendingCount > 1 ? (
            <span className="pi-ext-queue-count pi-tabular">
              +{pendingCount - 1} waiting
            </span>
          ) : null}
        </div>
        <div className="pi-ext-header-right">
          {remainingMs !== null ? (
            <span className="pi-ext-countdown pi-tabular">
              {Math.ceil(remainingMs / 1000)}s
            </span>
          ) : null}
          <button
            type="button"
            className="pi-ext-close pi-interactive"
            onClick={cancel}
            aria-label="Deny and close"
          >
            <CloseIcon size={13} />
          </button>
        </div>
      </div>

      <h2 className="pi-ext-title">{request.title}</h2>
      {request.message ? <p className="pi-ext-message">{request.message}</p> : null}

      <div className="pi-ext-footer">
        <span className="pi-ext-footer-note">Pi is paused until you respond.</span>
        <div className="pi-ext-actions">
          <button type="button" className="pi-overlay-btn pi-interactive" onClick={cancel}>
            <span>Cancel</span>
            <kbd className="pi-kbd">⎋</kbd>
          </button>
          <button
            ref={approveRef}
            type="button"
            className="pi-overlay-btn pi-overlay-btn-primary pi-interactive"
            onClick={approve}
          >
            <CheckIcon size={12} />
            <span>Approve</span>
            <kbd className="pi-kbd pi-kbd-on-solid">⏎</kbd>
          </button>
        </div>
      </div>
    </div>
  );
}

interface InputDialogProps {
  request: Extract<RpcExtensionUIDialogRequest, { method: "input" }>;
  pendingCount?: number;
  onRespond: (response: RpcExtensionUIResponse) => void;
}

function InputDialog({ request, pendingCount, onRespond }: InputDialogProps) {
  const [value, setValue] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setValue("");
    setValidationError(null);
    inputRef.current?.focus();
  }, [request.id]);

  const cancel = useCallback(() => {
    onRespond({ type: "extension_ui_response", id: request.id, cancelled: true });
  }, [onRespond, request.id]);

  const submit = useCallback(() => {
    if (value.trim().length === 0) {
      setValidationError("Please enter a value or press Escape to cancel.");
      inputRef.current?.focus();
      return;
    }
    onRespond({ type: "extension_ui_response", id: request.id, value });
  }, [onRespond, request.id, value]);

  const { remainingMs, progress } = useDialogTimeout(request.id, request.timeout, cancel);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    } else if (event.key === "Enter") {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="pi-ext-modal pi-anim-extension" onKeyDown={handleKeyDown}>
      {progress !== null ? (
        <div className="pi-ext-timeout-track" aria-hidden="true">
          <div
            className="pi-ext-timeout-fill"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      ) : null}

      <div className="pi-ext-header">
        <div className="pi-ext-header-left">
          <span className="pi-micro-badge" data-tone="accent">
            EXTENSION · INPUT
          </span>
          {pendingCount && pendingCount > 1 ? (
            <span className="pi-ext-queue-count pi-tabular">
              +{pendingCount - 1} waiting
            </span>
          ) : null}
        </div>
        <div className="pi-ext-header-right">
          {remainingMs !== null ? (
            <span className="pi-ext-countdown pi-tabular">
              {Math.ceil(remainingMs / 1000)}s
            </span>
          ) : null}
          <button
            type="button"
            className="pi-ext-close pi-interactive"
            onClick={cancel}
            aria-label="Cancel input"
          >
            <CloseIcon size={13} />
          </button>
        </div>
      </div>

      <h2 className="pi-ext-title">{request.title}</h2>

      <div className="pi-ext-field-group">
        <input
          ref={inputRef}
          type="text"
          className="pi-ext-text-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (validationError) setValidationError(null);
          }}
          placeholder={request.placeholder ?? "Enter response…"}
          aria-invalid={validationError ? "true" : "false"}
        />
        {validationError ? (
          <p className="pi-ext-validation" role="alert">
            {validationError}
          </p>
        ) : null}
      </div>

      <div className="pi-ext-footer">
        <span className="pi-ext-footer-note pi-tabular">{value.length} chars</span>
        <div className="pi-ext-actions">
          <button type="button" className="pi-overlay-btn pi-interactive" onClick={cancel}>
            <span>Cancel</span>
            <kbd className="pi-kbd">⎋</kbd>
          </button>
          <button
            type="button"
            className="pi-overlay-btn pi-overlay-btn-primary pi-interactive"
            onClick={submit}
          >
            <span>Submit</span>
            <kbd className="pi-kbd pi-kbd-on-solid">⏎</kbd>
          </button>
        </div>
      </div>
    </div>
  );
}

interface EditorDialogProps {
  request: Extract<RpcExtensionUIDialogRequest, { method: "editor" }>;
  pendingCount?: number;
  onRespond: (response: RpcExtensionUIResponse) => void;
}

function EditorDialog({ request, pendingCount, onRespond }: EditorDialogProps) {
  const [value, setValue] = useState(request.prefill ?? "");
  const [monospace, setMonospace] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setValue(request.prefill ?? "");
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [request.id, request.prefill]);

  const cancel = useCallback(() => {
    onRespond({ type: "extension_ui_response", id: request.id, cancelled: true });
  }, [onRespond, request.id]);

  const submit = useCallback(() => {
    onRespond({ type: "extension_ui_response", id: request.id, value });
  }, [onRespond, request.id, value]);

  const lineCount = useMemo(
    () => (value.length === 0 ? 1 : value.split("\n").length),
    [value],
  );

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="pi-ext-modal pi-ext-modal-editor pi-anim-extension" onKeyDown={handleKeyDown}>
      <div className="pi-ext-header">
        <div className="pi-ext-header-left">
          <span className="pi-micro-badge" data-tone="accent">
            EXTENSION · EDITOR
          </span>
          {pendingCount && pendingCount > 1 ? (
            <span className="pi-ext-queue-count pi-tabular">
              +{pendingCount - 1} waiting
            </span>
          ) : null}
        </div>
        <div className="pi-ext-header-right">
          <button
            type="button"
            className="pi-ext-mode-toggle pi-interactive"
            onClick={() => setMonospace((prev) => !prev)}
            aria-pressed={monospace}
          >
            {monospace ? "Mono" : "Prose"}
          </button>
          <button
            type="button"
            className="pi-ext-close pi-interactive"
            onClick={cancel}
            aria-label="Cancel editor"
          >
            <CloseIcon size={13} />
          </button>
        </div>
      </div>

      <h2 className="pi-ext-title">{request.title}</h2>

      <textarea
        ref={textareaRef}
        className="pi-ext-editor-textarea"
        data-mono={monospace ? "true" : "false"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        spellCheck={!monospace}
        placeholder="Write content…"
      />

      <div className="pi-ext-footer">
        <span className="pi-ext-footer-note pi-tabular">
          {lineCount} {lineCount === 1 ? "line" : "lines"} · {value.length} chars
        </span>
        <div className="pi-ext-actions">
          <button type="button" className="pi-overlay-btn pi-interactive" onClick={cancel}>
            <span>Cancel</span>
            <kbd className="pi-kbd">⎋</kbd>
          </button>
          <button
            type="button"
            className="pi-overlay-btn pi-overlay-btn-primary pi-interactive"
            onClick={submit}
          >
            <span>Save &amp; Continue</span>
            <kbd className="pi-kbd pi-kbd-on-solid">⌘⏎</kbd>
          </button>
        </div>
      </div>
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
  const dialogContainerRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogContainerRef, activeRequest !== null);

  return (
    <>
      {activeRequest ? (
        <div
          className="pi-overlay-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeRequest.title}
        >
          <div ref={dialogContainerRef} className="pi-overlay-center">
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
          </div>
        </div>
      ) : null}

      <ToastStack toasts={toasts} onDismiss={onDismissToast} />
    </>
  );
}
