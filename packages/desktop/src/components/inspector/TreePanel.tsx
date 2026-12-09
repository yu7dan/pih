import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { SessionTree } from "@pi-desktop/shared";
import {
  useActiveSession,
  useDaemonClient,
  useDesktopToasts,
  useWorkspaceOps,
} from "../../state/index.js";
import {
  OdometerNumber,
  ProgressRing,
  type MorphButtonState,
} from "../primitives/index.js";
import { TreeRow } from "./TreeRow.js";
import { flattenSessionTree, type FlatTreeRow } from "./inspector-helpers.js";

export function TreePanel() {
  const activeSession = useActiveSession();
  const { client } = useDaemonClient();
  const { pushToast } = useDesktopToasts();
  const { getSessionTree, forkFromEntry } = useWorkspaceOps();

  const [tree, setTree] = useState<SessionTree | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [forkState, setForkState] = useState<MorphButtonState>("idle");

  const sessionPath = activeSession?.sessionPath ?? null;
  const sessionId = activeSession?.sessionId ?? null;
  const turnCount = activeSession?.turnCount ?? 0;

  const loadTree = useCallback(async () => {
    if (!sessionPath) return;
    setLoading(true);
    setError(null);
    try {
      const next = await getSessionTree(sessionPath, sessionId ?? undefined);
      setTree(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session tree");
    } finally {
      setLoading(false);
    }
  }, [getSessionTree, sessionId, sessionPath]);

  useEffect(() => {
    if (sessionPath) {
      void loadTree();
    } else {
      setTree(null);
      setSelectedId(null);
    }
  }, [loadTree, sessionPath, turnCount]);

  useEffect(() => {
    if (!client || !sessionId) return;
    return client.onEvent("session.tree_updated", (payload) => {
      if (payload.sessionId === sessionId) {
        void loadTree();
      }
    });
  }, [client, loadTree, sessionId]);

  const rows = useMemo<FlatTreeRow[]>(
    () => (tree ? flattenSessionTree(tree) : []),
    [tree],
  );

  const handleFork = useCallback(
    async (entryId: string) => {
      if (!sessionId) return;
      setForkState("loading");
      try {
        const res = await forkFromEntry(entryId, sessionId);
        if (res.cancelled) {
          setForkState("idle");
          pushToast({ message: "Fork cancelled", notifyType: "info" });
          return;
        }
        setForkState("success");
        pushToast({ message: "Forked session from selected entry", notifyType: "info" });
        void loadTree();
      } catch (err) {
        setForkState("error");
        pushToast({
          message: err instanceof Error ? err.message : "Failed to fork session",
          notifyType: "error",
        });
      } finally {
        setTimeout(() => setForkState("idle"), 1600);
      }
    },
    [forkFromEntry, loadTree, pushToast, sessionId],
  );

  if (!activeSession) {
    return (
      <div className="pi-inspector-empty">
        Open or resume a session to explore its Pi v3 branch tree and fork points.
      </div>
    );
  }

  if (!sessionPath) {
    return (
      <div className="pi-inspector-empty">
        Send a prompt to persist this session and inspect its branch tree.
      </div>
    );
  }

  return (
    <div className="pi-tree-panel">
      <div className="pi-inspector-subbar">
        <div className="pi-tree-summary pi-mono pi-tabular">
          <span>
            <OdometerNumber value={tree?.entryCount ?? 0} suffix=" entries" />
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <OdometerNumber
              value={tree?.branches.length ?? 0}
              suffix={(tree?.branches.length ?? 0) === 1 ? " branch" : " branches"}
            />
          </span>
        </div>
        <button
          type="button"
          className="pi-inspector-icon-btn"
          title="Refresh branch tree"
          aria-label="Refresh branch tree"
          onClick={() => void loadTree()}
        >
          <RefreshCw size={13} strokeWidth={1.75} className={loading ? "pi-spin" : ""} />
        </button>
      </div>

      {error ? <div className="pi-inspector-inline-error">{error}</div> : null}

      <div className="pi-inspector-scroll scrollbar-sleek">
        {loading && !tree ? (
          <div className="pi-inspector-loading">
            <ProgressRing progress={0} indeterminate size={16} strokeWidth={2} />
            <span>Reading Pi v3 session tree…</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="pi-inspector-empty">No entries recorded in this session yet.</div>
        ) : (
          <div className="pi-tree-list" role="tree" aria-label="Session branch tree">
            {rows.map((row) => (
              <TreeRow
                key={row.id}
                row={row}
                isSelected={row.id === selectedId}
                forkState={forkState}
                onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
                onFork={(id) => void handleFork(id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
