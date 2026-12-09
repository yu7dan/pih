import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type {
  RpcExtensionUIDialogRequest,
  RpcExtensionUIResponse,
} from "@pi-desktop/shared";
import { SegmentedControl, TACTILE_TAP } from "../primitives/index.js";
import { DialogHeader, useDialogTimeout } from "./dialog-helpers.js";

export { SelectDialog } from "./ExtensionSelectDialog.js";

// ============================================================================
// Confirm Dialog
// ============================================================================

export function ConfirmDialog({
  request,
  pendingCount,
  onRespond,
}: {
  readonly request: Extract<RpcExtensionUIDialogRequest, { method: "confirm" }>;
  readonly pendingCount?: number;
  readonly onRespond: (response: RpcExtensionUIResponse) => void;
}) {
  const reducedMotion = useReducedMotion();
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
    <div className="pi-ext-modal" onKeyDown={handleKeyDown}>
      {progress !== null ? (
        <div className="pi-ext-timeout-track" aria-hidden="true">
          <div className="pi-ext-timeout-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
      ) : null}

      <DialogHeader
        label="Extension · Confirm"
        pendingCount={pendingCount}
        remainingMs={remainingMs}
        onCancel={cancel}
        cancelLabel="Cancel confirmation"
      />

      <h2 className="pi-ext-title">{request.title}</h2>
      {request.message ? (
        <p className="pi-ext-message scrollbar-sleek">{request.message}</p>
      ) : null}

      <div className="pi-ext-footer">
        <span className="pi-ext-footer-note">Pi is paused until you respond.</span>
        <div className="pi-ext-actions">
          <motion.button
            type="button"
            className="pi-overlay-btn-ghost"
            whileTap={reducedMotion ? undefined : TACTILE_TAP}
            onClick={cancel}
          >
            Cancel
          </motion.button>
          <motion.button
            ref={approveRef}
            type="button"
            className="pi-overlay-btn-primary"
            whileTap={reducedMotion ? undefined : TACTILE_TAP}
            onClick={approve}
          >
            <Check size={13} strokeWidth={2} />
            <span>Approve</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Input Dialog
// ============================================================================

export function InputDialog({
  request,
  pendingCount,
  onRespond,
}: {
  readonly request: Extract<RpcExtensionUIDialogRequest, { method: "input" }>;
  readonly pendingCount?: number;
  readonly onRespond: (response: RpcExtensionUIResponse) => void;
}) {
  const reducedMotion = useReducedMotion();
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
    <div className="pi-ext-modal" onKeyDown={handleKeyDown}>
      {progress !== null ? (
        <div className="pi-ext-timeout-track" aria-hidden="true">
          <div className="pi-ext-timeout-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
      ) : null}

      <DialogHeader
        label="Extension · Input"
        pendingCount={pendingCount}
        remainingMs={remainingMs}
        onCancel={cancel}
        cancelLabel="Cancel input"
      />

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
          <motion.button
            type="button"
            className="pi-overlay-btn-ghost"
            whileTap={reducedMotion ? undefined : TACTILE_TAP}
            onClick={cancel}
          >
            Cancel
          </motion.button>
          <motion.button
            type="button"
            className="pi-overlay-btn-primary"
            whileTap={reducedMotion ? undefined : TACTILE_TAP}
            onClick={submit}
          >
            Submit
          </motion.button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Editor Dialog
// ============================================================================

const EDITOR_MODE_OPTIONS = [
  { value: "mono" as const, label: "Mono" },
  { value: "prose" as const, label: "Prose" },
];

export function EditorDialog({
  request,
  pendingCount,
  onRespond,
}: {
  readonly request: Extract<RpcExtensionUIDialogRequest, { method: "editor" }>;
  readonly pendingCount?: number;
  readonly onRespond: (response: RpcExtensionUIResponse) => void;
}) {
  const reducedMotion = useReducedMotion();
  const [value, setValue] = useState(request.prefill ?? "");
  const [mode, setMode] = useState<"mono" | "prose">("mono");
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
    <div className="pi-ext-modal pi-ext-modal-editor" onKeyDown={handleKeyDown}>
      <DialogHeader
        label="Extension · Editor"
        pendingCount={pendingCount}
        onCancel={cancel}
        cancelLabel="Cancel editor"
        extraRight={
          <SegmentedControl
            options={EDITOR_MODE_OPTIONS}
            value={mode}
            onChange={setMode}
            layoutId="ext-editor-font-mode"
            size="sm"
            ariaLabel="Editor typography mode"
          />
        }
      />

      <h2 className="pi-ext-title">{request.title}</h2>

      <textarea
        ref={textareaRef}
        className="pi-ext-editor-textarea scrollbar-sleek"
        data-mono={mode === "mono" ? "true" : "false"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        spellCheck={mode === "prose"}
        placeholder="Write content…"
      />

      <div className="pi-ext-footer">
        <span className="pi-ext-footer-note pi-tabular">
          {lineCount} {lineCount === 1 ? "line" : "lines"} · {value.length} chars
        </span>
        <div className="pi-ext-actions">
          <motion.button
            type="button"
            className="pi-overlay-btn-ghost"
            whileTap={reducedMotion ? undefined : TACTILE_TAP}
            onClick={cancel}
          >
            Cancel
          </motion.button>
          <motion.button
            type="button"
            className="pi-overlay-btn-primary"
            whileTap={reducedMotion ? undefined : TACTILE_TAP}
            onClick={submit}
          >
            <span>Save &amp; Continue</span>
            <kbd className="pi-kbd pi-kbd-on-solid">⌘⏎</kbd>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
