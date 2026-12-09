import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { OdometerNumber } from "../primitives/index.js";

export function renderHighlightedText(text: string, indices: number[]) {
  if (indices.length === 0) return text;
  const set = new Set(indices);
  const parts: Array<{ value: string; hit: boolean }> = [];

  for (let i = 0; i < text.length; i += 1) {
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

export function useDialogTimeout(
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

export interface DialogHeaderProps {
  readonly label: string;
  readonly pendingCount?: number;
  readonly remainingMs?: number | null;
  readonly onCancel: () => void;
  readonly cancelLabel: string;
  readonly extraRight?: ReactNode;
}

export function DialogHeader({
  label,
  pendingCount,
  remainingMs,
  onCancel,
  cancelLabel,
  extraRight,
}: DialogHeaderProps) {
  return (
    <div className="pi-ext-header">
      <div className="pi-ext-header-left">
        <span className="pi-ext-kind-label">{label}</span>
        {pendingCount && pendingCount > 1 ? (
          <span className="pi-ext-queue-count pi-tabular">
            +{pendingCount - 1} waiting
          </span>
        ) : null}
      </div>
      <div className="pi-ext-header-right">
        {extraRight}
        {remainingMs !== null && remainingMs !== undefined ? (
          <OdometerNumber
            value={Math.ceil(remainingMs / 1000)}
            suffix="s"
            className="pi-ext-countdown"
          />
        ) : null}
        <button
          type="button"
          className="pi-ext-close pi-interactive"
          onClick={onCancel}
          aria-label={cancelLabel}
        >
          <X size={13} strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}
