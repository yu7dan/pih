import { useCallback, useEffect, useState } from "react";
import type { ContextUsage, GitBranchInfo, SessionStats } from "@pi-desktop/shared";
import { Check, ChevronDown, GitBranch, Minimize2 } from "lucide-react";
import { formatCompactTokens } from "../../lib/format.js";
import { useDesktopToasts } from "../../state/toast-store.js";
import { useWorkspaceOps } from "../../state/useWorkspaceOps.js";
import {
  FloatingPopover,
  MorphButton,
  OdometerNumber,
  ProgressRing,
  ShimmerText,
  type MorphButtonState,
} from "../primitives/index.js";

function formatCost(cost: number | undefined): string {
  if (cost === undefined || !Number.isFinite(cost) || cost <= 0) return "$0.00";
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(2)}`;
}

export interface GitBranchPopoverProps {
  readonly cwd: string;
  readonly currentBranch?: string;
  readonly sessionKey: string;
}

export function GitBranchPopover({
  cwd,
  currentBranch,
  sessionKey,
}: GitBranchPopoverProps) {
  const workspaceOps = useWorkspaceOps();
  const { pushToast } = useDesktopToasts();

  const [open, setOpen] = useState(false);
  const [branches, setBranches] = useState<GitBranchInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState<string | null>(null);

  useEffect(() => {
    setOpen(false);
  }, [sessionKey]);

  useEffect(() => {
    if (!open || !cwd) return;
    let active = true;
    setLoading(true);
    setError(null);

    void workspaceOps
      .getGitBranches(cwd)
      .then((res) => {
        if (!active) return;
        setBranches(res.branches);
        if (!res.isGitRepo) setError("Not a Git repository");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load branches");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cwd, open, workspaceOps]);

  const handleCheckout = useCallback(
    async (branchName: string) => {
      setCheckingOut(branchName);
      setError(null);
      try {
        await workspaceOps.checkoutGitBranch(cwd, branchName);
        setOpen(false);
        pushToast({ message: `Switched branch to ${branchName}`, notifyType: "info" });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : `Could not checkout ${branchName}`);
      } finally {
        setCheckingOut(null);
      }
    },
    [cwd, pushToast, workspaceOps],
  );

  return (
    <FloatingPopover
      open={open}
      onOpenChange={setOpen}
      align="start"
      side="bottom"
      sideOffset={6}
      ariaLabel="Switch Git branch"
      className="pi-branch-popover"
      trigger={
        <button
          type="button"
          className="pi-titlebar-branch pi-mono pi-interactive"
          data-open={open}
          onClick={() => setOpen((prev) => !prev)}
          title="Switch Git branch"
          aria-expanded={open}
        >
          <GitBranch size={11} strokeWidth={1.65} aria-hidden="true" />
          <span>{currentBranch ?? "HEAD"}</span>
          <ChevronDown size={10} strokeWidth={1.7} aria-hidden="true" />
        </button>
      }
    >
      <div className="pi-popover-header">
        <span className="pi-label-caps">Branches</span>
        <span className="pi-popover-meta pi-mono pi-tabular">{branches.length}</span>
      </div>

      {loading ? (
        <div className="pi-popover-status">
          <ShimmerText active>Loading branches…</ShimmerText>
        </div>
      ) : error ? (
        <div className="pi-popover-error">{error}</div>
      ) : branches.length === 0 ? (
        <div className="pi-popover-empty">No local branches found</div>
      ) : (
        <div className="pi-popover-list scrollbar-sleek">
          {branches.map((branch) => {
            const isBusy = checkingOut === branch.name;
            return (
              <button
                key={branch.name}
                type="button"
                className="pi-branch-option"
                data-selected={branch.current}
                disabled={branch.current || checkingOut !== null}
                onClick={() => void handleCheckout(branch.name)}
              >
                <span className="pi-branch-option__left">
                  <GitBranch size={12} strokeWidth={1.6} aria-hidden="true" />
                  <span className="pi-branch-option__name pi-mono">{branch.name}</span>
                </span>
                <span className="pi-branch-option__right pi-mono pi-tabular">
                  {branch.ahead || branch.behind ? (
                    <span className="pi-branch-option__sync">
                      {branch.ahead ? `↑${branch.ahead}` : ""}
                      {branch.behind ? `↓${branch.behind}` : ""}
                    </span>
                  ) : null}
                  {isBusy ? (
                    <ProgressRing progress={0.4} size={12} strokeWidth={1.75} indeterminate />
                  ) : branch.current ? (
                    <Check size={12} strokeWidth={2} />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </FloatingPopover>
  );
}

export interface ContextUsagePopoverProps {
  readonly contextUsage: ContextUsage;
  readonly stats: SessionStats | null;
  readonly isCompacting: boolean;
  readonly sessionKey: string;
  readonly onCompact: () => Promise<void>;
}

export function ContextUsagePopover({
  contextUsage,
  stats,
  isCompacting,
  sessionKey,
  onCompact,
}: ContextUsagePopoverProps) {
  const [open, setOpen] = useState(false);
  const [compactState, setCompactState] = useState<MorphButtonState>("idle");

  useEffect(() => {
    setOpen(false);
    setCompactState("idle");
  }, [sessionKey]);

  const handleCompact = useCallback(async () => {
    if (compactState === "loading") return;
    setCompactState("loading");
    try {
      await onCompact();
      setCompactState("success");
      window.setTimeout(() => setCompactState("idle"), 1800);
    } catch {
      setCompactState("error");
      window.setTimeout(() => setCompactState("idle"), 2000);
    }
  }, [compactState, onCompact]);

  const pct = contextUsage.percent;
  const fraction = pct !== null ? Math.max(0, Math.min(1, pct / 100)) : 0;
  const ringTone = pct !== null && pct >= 80 ? "warning" : "neutral";

  return (
    <FloatingPopover
      open={open}
      onOpenChange={setOpen}
      align="end"
      side="bottom"
      sideOffset={6}
      ariaLabel="Context window and token breakdown"
      className="pi-context-popover"
      trigger={
        <button
          type="button"
          className="pi-context-trigger pi-interactive"
          data-open={open}
          onClick={() => setOpen((prev) => !prev)}
          title="Context window usage"
          aria-expanded={open}
        >
          <ProgressRing
            progress={fraction}
            size={15}
            strokeWidth={1.75}
            indeterminate={isCompacting}
            tone={ringTone}
            ariaLabel="Context usage"
          />
          <span className="pi-context-trigger__pct pi-mono">
            {pct !== null ? <OdometerNumber value={Math.round(pct)} suffix="%" /> : "—"}
          </span>
        </button>
      }
    >
      <div className="pi-popover-header">
        <span className="pi-label-caps">Context Window</span>
        <span className="pi-popover-meta pi-mono pi-tabular">
          {formatCompactTokens(contextUsage.tokens)} /{" "}
          {formatCompactTokens(contextUsage.contextWindow)}
        </span>
      </div>

      {stats ? (
        <div className="pi-context-grid pi-mono pi-tabular">
          <div className="pi-context-row">
            <span>Input</span>
            <span>{formatCompactTokens(stats.tokens.input)}</span>
          </div>
          <div className="pi-context-row">
            <span>Output</span>
            <span>{formatCompactTokens(stats.tokens.output)}</span>
          </div>
          <div className="pi-context-row">
            <span>Cache read</span>
            <span>{formatCompactTokens(stats.tokens.cacheRead)}</span>
          </div>
          <div className="pi-context-row">
            <span>Cache write</span>
            <span>{formatCompactTokens(stats.tokens.cacheWrite)}</span>
          </div>
          <div className="pi-context-row pi-context-row--strong">
            <span>Session cost</span>
            <span>{formatCost(stats.cost)}</span>
          </div>
        </div>
      ) : null}

      <div className="pi-context-popover__foot">
        <MorphButton
          size="sm"
          variant="secondary"
          state={isCompacting ? "loading" : compactState}
          idleLabel="Compact context"
          loadingLabel="Compacting…"
          successLabel="Compacted"
          errorLabel="Compact failed"
          idleIcon={<Minimize2 size={12} strokeWidth={1.65} />}
          onClick={() => void handleCompact()}
          className="pi-context-compact-btn"
        />
      </div>
    </FloatingPopover>
  );
}
