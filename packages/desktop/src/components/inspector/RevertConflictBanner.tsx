import { AlertTriangle, X } from "lucide-react";
import { MorphButton } from "../primitives/index.js";

export interface RevertConflictBannerProps {
  readonly message: string;
  readonly onForceRevert: () => Promise<void>;
  readonly onDismiss: () => void;
}

export function RevertConflictBanner({
  message,
  onForceRevert,
  onDismiss,
}: RevertConflictBannerProps) {
  return (
    <div className="pi-conflict-banner" role="alert">
      <div className="pi-conflict-banner__head">
        <AlertTriangle size={14} strokeWidth={1.75} />
        <span>Uncommitted post-turn edits detected</span>
        <button
          type="button"
          className="pi-inspector-icon-btn"
          aria-label="Dismiss conflict warning"
          onClick={onDismiss}
        >
          <X size={12} strokeWidth={1.75} />
        </button>
      </div>
      <p className="pi-conflict-banner__text">{message}</p>
      <div className="pi-conflict-banner__actions">
        <MorphButton
          size="sm"
          variant="destructive"
          requireConfirm
          idleLabel="Force overwrite"
          confirmLabel="Confirm force revert"
          onClick={() => void onForceRevert()}
        />
      </div>
    </div>
  );
}
