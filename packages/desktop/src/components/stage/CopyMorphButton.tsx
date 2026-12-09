import { memo, useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Copy } from "lucide-react";
import { MorphButton } from "../primitives/index.js";

export interface CopyMorphButtonProps {
  readonly getText: () => string;
  readonly idleLabel?: string;
  readonly copiedLabel?: string;
  readonly title?: string;
  readonly ariaLabel?: string;
  readonly iconOnly?: boolean;
  readonly className?: string;
}

export const CopyMorphButton = memo(function CopyMorphButton({
  getText,
  idleLabel = "Copy",
  copiedLabel = "Copied",
  title,
  ariaLabel,
  iconOnly = false,
  className,
}: CopyMorphButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      const text = getText();
      if (!text) return;
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        void navigator.clipboard.writeText(text).catch(() => {});
      }
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1700);
    },
    [getText],
  );

  const label = iconOnly ? null : idleLabel;
  const doneLabel = iconOnly ? null : copiedLabel;
  const combinedClass = [
    "pi-copy-morph-btn",
    iconOnly ? "pi-copy-morph-btn--icon" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <MorphButton
      state={copied ? "success" : "idle"}
      variant="ghost"
      size="sm"
      idleLabel={label}
      successLabel={doneLabel}
      idleIcon={<Copy size={12} strokeWidth={1.6} />}
      successIcon={<Check size={12} strokeWidth={2} />}
      title={title ?? (copied ? copiedLabel : idleLabel)}
      ariaLabel={ariaLabel ?? (copied ? copiedLabel : idleLabel)}
      className={combinedClass}
      onClick={handleClick}
    />
  );
});
